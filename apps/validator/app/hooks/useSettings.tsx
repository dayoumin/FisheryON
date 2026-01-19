'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

// 국명 DB 타입
export type KoreanNameDataSource = 'NIBR' | 'MBRIS';

// 테마 타입 (useTheme에서 가져옴)
export type Theme = 'light' | 'dark' | 'auto';

// 설정 인터페이스
export interface Settings {
    koreanNameDataSource: KoreanNameDataSource;
    theme: Theme;
}

// 기본 설정값
export const DEFAULT_SETTINGS: Settings = {
    koreanNameDataSource: 'MBRIS',  // 기본값: 해양수산생물종목록
    theme: 'auto'  // 기본값: 자동 (시스템 설정 따름)
};

// Context 타입
interface SettingsContextType {
    settings: Settings;
    koreanNameDataSource: KoreanNameDataSource;
    setKoreanNameDataSource: (source: KoreanNameDataSource) => void;
    theme: Theme;
    setTheme: (theme: Theme) => void;
    resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

/**
 * 설정 Provider
 * - 국명 DB 선택 (NIBR/MBRIS)
 * - 테마 설정 (light/dark/auto)
 * - localStorage에 저장
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

    // localStorage에서 설정 로드
    useEffect(() => {
        if (typeof window === 'undefined') return;

        try {
            const savedSettings = localStorage.getItem('app-settings');
            console.log('[useSettings] localStorage raw:', savedSettings);
            if (savedSettings) {
                const parsed = JSON.parse(savedSettings) as Settings;
                console.log('[useSettings] Parsed settings:', parsed);
                setSettings({
                    koreanNameDataSource: parsed.koreanNameDataSource || DEFAULT_SETTINGS.koreanNameDataSource,
                    theme: parsed.theme || DEFAULT_SETTINGS.theme
                });
            } else {
                console.log('[useSettings] No saved settings, using defaults:', DEFAULT_SETTINGS);
            }
        } catch (error) {
            console.warn('Failed to load settings from localStorage:', error);
        }
    }, []);

    // localStorage에 설정 저장
    useEffect(() => {
        if (typeof window === 'undefined') return;

        try {
            localStorage.setItem('app-settings', JSON.stringify(settings));
        } catch (error) {
            console.warn('Failed to save settings to localStorage:', error);
        }
    }, [settings]);

    const setKoreanNameDataSource = (source: KoreanNameDataSource) => {
        console.log('[useSettings] setKoreanNameDataSource called with:', source);
        setSettings(prev => {
            const newSettings = { ...prev, koreanNameDataSource: source };
            console.log('[useSettings] New settings:', newSettings);
            return newSettings;
        });
    };

    const setTheme = (theme: Theme) => {
        setSettings(prev => ({ ...prev, theme }));
    };

    const resetSettings = () => {
        setSettings(DEFAULT_SETTINGS);
    };

    const contextValue: SettingsContextType = {
        settings,
        koreanNameDataSource: settings.koreanNameDataSource,
        setKoreanNameDataSource,
        theme: settings.theme,
        setTheme,
        resetSettings
    };

    return (
        <SettingsContext.Provider value={contextValue}>
            {children}
        </SettingsContext.Provider>
    );
}

/**
 * 설정 Hook
 *
 * @example
 * ```tsx
 * const { koreanNameDataSource, setKoreanNameDataSource } = useSettings();
 *
 * // 데이터 소스 변경
 * setKoreanNameDataSource('MBRIS');
 *
 * // 현재 데이터 소스 확인
 * if (koreanNameDataSource === 'NIBR') {
 *   // NIBR 데이터 사용
 * } else {
 *   // MBRIS 데이터 사용
 * }
 * ```
 */
export function useSettings() {
    const context = useContext(SettingsContext);
    if (context === undefined) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
}

/**
 * 데이터 소스 정보
 */
export const DATA_SOURCE_INFO: Record<KoreanNameDataSource, {
    name: string;
    description: string;
    fullName: string;
}> = {
    NIBR: {
        name: 'NIBR',
        fullName: '국가생물종목록',
        description: '국립생물자원관의 국가생물종목록 (육상 및 해양 생물 포함)'
    },
    MBRIS: {
        name: 'MBRIS',
        fullName: '해양수산생물종목록',
        description: '국립해양생물자원관의 해양수산생물종목록 (해양 및 담수 생물 특화)'
    }
};
