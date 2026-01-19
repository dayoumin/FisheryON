import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Home from '../../app/page'
import { server } from '../mocks/server'
import { http, HttpResponse } from 'msw'
import { API_ENDPOINTS } from '../../app/constants'

describe('Home Page - Integration Tests', () => {
  // 모든 테스트 시작 전 MSW 서버를 실행합니다.
  beforeAll(() => server.listen())
  // 각 테스트가 끝난 후 핸들러를 리셋하여 테스트 간 영향을 없앱니다.
  afterEach(() => server.resetHandlers())
  // 모든 테스트가 끝난 후 MSW 서버를 종료합니다.
  afterAll(() => server.close())

  beforeEach(() => {
    // 모든 테스트 전에 Home 컴포넌트를 렌더링합니다.
    render(<Home />)
  })

  it('should show loading state and display results on successful manual validation', async () => {
    const user = userEvent.setup()

    const input = screen.getByPlaceholderText(/학명을 입력하세요/i)
    const validateButton = screen.getByRole('button', { name: /검증하기/i })

    // 1. 입력 필드에 학명 입력
    await user.type(input, 'Homo sapiens, Panthera leo')

    // 2. '학명 검증하기' 버튼 클릭
    await user.click(validateButton)

    // 3. 로딩 상태 확인 (더 유연한 텍스트 매칭)
    expect(await screen.findByText(/진행 중/i)).toBeInTheDocument()

    // 4. API 호출 후 결과가 정상적으로 표시되는지 확인
    await waitFor(() => {
      expect(screen.getAllByText('Homo sapiens')[0]).toBeInTheDocument()
      expect(screen.getAllByText('Panthera leo')[0]).toBeInTheDocument()
    }, { timeout: 3000 })

    // 5. 로딩 상태가 해제되었는지 확인
    expect(screen.queryByText(/진행 중/i)).not.toBeInTheDocument()
  })

  it('should display an error message when API call fails', async () => {
    const user = userEvent.setup()
    // API가 에러를 반환하도록 핸들러를 오버라이드
    server.use(
      http.post(API_ENDPOINTS.VALIDATE_NAMES, () => {
        return HttpResponse.json({ error: 'Server error' }, { status: 500 })
      })
    )

    const input = screen.getByPlaceholderText(/학명을 입력하세요/i)
    const validateButton = screen.getByRole('button', { name: /검증하기/i })

    // 1. 입력 필드에 학명 입력
    await user.type(input, 'Test species')

    // 2. '학명 검증하기' 버튼 클릭
    await user.click(validateButton)

    // 3. 에러 메시지가 표시되는지 확인
    expect(await screen.findByText('Server error')).toBeInTheDocument()
  })

  it('should disable validation button if no database is selected', async () => {
    const user = userEvent.setup()

    // 1. 모든 데이터베이스 체크 해제 (기본적으로 WoRMS가 선택되어 있으므로)
    const wormsCheckbox = screen.getByRole('checkbox', { name: /WoRMS/i })
    await user.click(wormsCheckbox)

    const input = screen.getByPlaceholderText(/학명을 입력하세요/i)
    const validateButton = screen.getByRole('button', { name: /검증하기/i })

    // 2. 입력 필드에 학명 입력
    await user.type(input, 'Test species')

    // 3. 검증 버튼이 비활성화되어 있는지 확인
    expect(validateButton).toBeDisabled()
  })

  it('should handle file upload and validation successfully', async () => {
    const user = userEvent.setup()

    // 1. '파일 업로드' 탭으로 전환
    const fileTab = screen.getByRole('tab', { name: /파일 업로드/i })
    await user.click(fileTab)

    // 2. 파일 input 찾기
    const fileInput = screen.getByLabelText(/파일 선택/i)
    const file = new File(['"scientificName"\n"Felis catus"\n"Canis lupus"'], 'names.csv', { type: 'text/csv' })
    
    // 파일 업로드
    await user.upload(fileInput, file)

    // 3. '검증하기' 버튼 클릭
    const validateButton = screen.getByRole('button', { name: /검증하기/i })
    await user.click(validateButton)

    // 4. 로딩 상태(진행률 표시기) 확인
    expect(await screen.findByText(/진행 중/i)).toBeInTheDocument()

    // 5. API 호출 후 결과가 정상적으로 표시되는지 확인
    await waitFor(() => {
      expect(screen.getByText('Felis catus')).toBeInTheDocument()
      expect(screen.getByText('Canis lupus')).toBeInTheDocument()
    }, { timeout: 3000 })

    // 6. 로딩 상태가 해제되었는지 확인
    expect(screen.queryByText(/진행 중/i)).not.toBeInTheDocument()
  })

  it('should display an error message when file parsing fails', async () => {
    const user = userEvent.setup()
    // API가 에러를 반환하도록 핸들러를 오버라이드
    server.use(
      http.post(API_ENDPOINTS.PARSE_FILE, () => {
        return HttpResponse.json({ error: 'Invalid file format' }, { status: 400 })
      })
    )

    // 1. '파일 업로드' 탭으로 전환
    const fileTab = screen.getByRole('tab', { name: /파일 업로드/i })
    await user.click(fileTab)

    // 2. 파일 업로드
    const fileInput = screen.getByLabelText(/파일 선택/i)
    const file = new File(['invalid content'], 'invalid.csv', { type: 'text/csv' })
    await user.upload(fileInput, file)

    const validateButton = screen.getByRole('button', { name: /검증하기/i })
    await user.click(validateButton)

    // 3. 에러 메시지가 표시되는지 확인
    expect(await screen.findByText('Invalid file format')).toBeInTheDocument()
  })
})
