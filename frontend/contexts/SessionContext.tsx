import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect, useRef } from 'react';
import type { DesignSession, SessionContextType, User } from '../types';
import { AIStatus } from '../types';
import { INITIAL_PUMP_DESIGN, INITIAL_FEASIBILITY_RESULT } from '../constants';
import { geminiService } from '../services/geminiService'; // Assuming geminiService handles API calls

const LOCAL_STORAGE_KEY = 'intelligent-pc-pump-design-session';
const AUTO_SAVE_DEBOUNCE_MS = 1500;

const CLEAN_SESSION: DesignSession = {
    pumpDesign: INITIAL_PUMP_DESIGN,
    feasibilityResult: INITIAL_FEASIBILITY_RESULT,
    geometryResult: null,
    performanceCurveData: null,
    cfdProposal: null,
    selectedSimulations: [],
    selectionConfirmed: false,
    simulationFiles: null,
    conceptualComponentFiles: null,
    manufacturingComponentFiles: null,
    manufacturingParameters: null,
    designState: 'Draft',
    designVersion: 1,
    designName: '',
    designNotes: '',
};

const getInitialState = (): { session: DesignSession; lastSaved: string | null } => {
    const savedSessionRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (savedSessionRaw) {
        try {
            const savedState = JSON.parse(savedSessionRaw);
            const { lastSaved, ...sessionData } = savedState;
            if (sessionData.pumpDesign) {
                const mergedPumpDesign = { ...CLEAN_SESSION.pumpDesign, ...sessionData.pumpDesign };
                return {
                    session: { ...CLEAN_SESSION, ...sessionData, pumpDesign: mergedPumpDesign },
                    lastSaved: lastSaved || null,
                };
            }
        } catch (error) {
            console.error("Failed to parse saved session from localStorage", error);
        }
    }
    return { session: CLEAN_SESSION, lastSaved: null };
};

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export const useSession = (): SessionContextType => {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
};

interface SessionProviderProps {
  children: ReactNode;
}

export const SessionProvider: React.FC<SessionProviderProps> = ({ children }) => {
    const [initialState] = useState(getInitialState);
    const [session, setSession] = useState<DesignSession>(initialState.session);
    const [lastSaved, setLastSaved] = useState<string | null>(initialState.lastSaved);
    const [aiStatus, setAiStatus] = useState<AIStatus>(AIStatus.Ready);
    const [isSaving, setIsSaving] = useState(false);
    const autoSaveTimeoutRef = useRef<number | null>(null);

    // Auth state
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoadingAuth, setIsLoadingAuth] = useState(true);

    // Check session on mount
    useEffect(() => {
        const checkUserSession = async () => {
            try {
                const data = await geminiService.checkSession();
                if (data.user) {
                    setCurrentUser(data.user);
                    setIsAuthenticated(true);
                } else {
                    setCurrentUser(null);
                    setIsAuthenticated(false);
                }
            } catch (error) {
                console.error("Session check failed", error);
                setCurrentUser(null);
                setIsAuthenticated(false);
            } finally {
                setIsLoadingAuth(false);
            }
        };
        checkUserSession();
    }, []);

    const login = useCallback(async (username: string, password: string) => {
        try {
            const data = await geminiService.login(username, password);
            setCurrentUser(data.user);
            setIsAuthenticated(true);
        } catch (error) {
            console.error("Login failed", error);
            throw error; // Re-throw to be caught by the login form
        }
    }, []);

    const logout = useCallback(async () => {
        try {
            await geminiService.logout();
            setCurrentUser(null);
            setIsAuthenticated(false);
        } catch (error) {
            console.error("Logout failed", error);
        }
    }, []);

    const updateSession = useCallback((updates: Partial<DesignSession> | ((prev: DesignSession) => Partial<DesignSession>)) => {
        setSession(prev => {
            const changes = typeof updates === 'function' ? updates(prev) : updates;
            return { ...prev, ...changes };
        });
    }, []);
    
    const createNewSession = useCallback(() => {
        if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
        setSession(CLEAN_SESSION);
        setLastSaved(null);
        setAiStatus(AIStatus.Ready);
        localStorage.removeItem(LOCAL_STORAGE_KEY);
    }, []);

    const saveSession = useCallback(() => {
        if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
        setIsSaving(true);
        try {
            const saveTime = new Date().toISOString();
            const stateToSave = { ...session, lastSaved: saveTime };
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateToSave));
            setLastSaved(saveTime);
        } catch (error) {
            console.error("Failed to save session to localStorage", error);
        } finally {
            setTimeout(() => setIsSaving(false), 500); // Keep saving indicator for a moment
        }
    }, [session]);
    
    // Auto-save effect
    useEffect(() => {
        if (autoSaveTimeoutRef.current) {
            clearTimeout(autoSaveTimeoutRef.current);
        }
        autoSaveTimeoutRef.current = window.setTimeout(() => {
            saveSession();
        }, AUTO_SAVE_DEBOUNCE_MS);

        return () => {
            if (autoSaveTimeoutRef.current) {
                clearTimeout(autoSaveTimeoutRef.current);
            }
        };
    }, [session, saveSession]);

    const contextValue: SessionContextType = {
        session,
        lastSaved,
        isSaving,
        updateSession,
        createNewSession,
        saveSession,
        aiStatus,
        setAiStatus,
        currentUser,
        isAuthenticated,
        isLoadingAuth,
        login,
        logout,
    };

    return (
        <SessionContext.Provider value={contextValue}>
            {children}
        </SessionContext.Provider>
    );
};