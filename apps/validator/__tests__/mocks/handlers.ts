import { http, HttpResponse } from 'msw'
import { API_ENDPOINTS } from '../../app/constants'

export const handlers = [
  // Manual Validation
  http.post(API_ENDPOINTS.VALIDATE_NAMES, async ({ request }) => {
    const { names } = await request.json() as { names: string[] };
    const results = names.map(name => {
      const isInvalid = name.toLowerCase().includes('error') || name.toLowerCase().includes('invalidus');
      return {
        scientificName: name,
        isValid: !isInvalid,
        status: isInvalid ? 'invalid' : 'accepted',
        acceptedName: isInvalid ? null : name,
        authority: isInvalid ? null : 'Linnaeus, 1758',
        kingdom: 'Animalia',
        // ... 다른 필드들도 실제와 유사하게 채울 수 있습니다.
      };
    });
    return HttpResponse.json({ results })
  }),

  // File Parse
  http.post(API_ENDPOINTS.PARSE_FILE, () => {
    return HttpResponse.json({ names: ['Felis catus', 'Canis lupus'] })
  }),

  // File Validation
  http.post(API_ENDPOINTS.VALIDATE_NAMES_FILE, async ({ request }) => {
    const { names } = await request.json() as { names: string[] };
    // Make this handler as realistic as the manual validation one
    const results = names.map(name => {
      const isInvalid = name.toLowerCase().includes('error') || name.toLowerCase().includes('invalidus');
      return {
        scientificName: name,
        isValid: !isInvalid,
        status: isInvalid ? 'invalid' : 'accepted',
        acceptedName: isInvalid ? null : name,
        authority: isInvalid ? null : 'Linnaeus, 1758',
        kingdom: 'Animalia',
      };
    });
    return HttpResponse.json({ results })
  }),
]