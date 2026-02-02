import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import type {
  AnalysisSession,
  SessionMessage,
  GeneratedTicket,
  CreateAnalysisSession,
  CreateSessionMessage,
  MessagePhase,
  UpdateGeneratedTicket,
} from 'shared/types';
import { analysisSessionsApi, generatedTicketsApi } from '@/lib/api';

interface AnalysisContextType {
  // Session state
  currentSession: AnalysisSession | null;
  sessions: AnalysisSession[];
  messages: SessionMessage[];
  tickets: GeneratedTicket[];
  isLoading: boolean;
  error: string | null;

  // Session actions
  loadSessions: () => Promise<void>;
  createSession: (data: CreateAnalysisSession) => Promise<AnalysisSession>;
  loadSession: (sessionId: string) => Promise<void>;
  clearSession: () => void;

  // Message actions
  sendMessage: (content: string, phase: MessagePhase) => Promise<SessionMessage>;

  // Ticket actions
  loadTickets: () => Promise<void>;
  updateTicket: (ticketId: string, data: UpdateGeneratedTicket) => Promise<void>;
  deleteTicket: (ticketId: string) => Promise<void>;
}

const AnalysisContext = createContext<AnalysisContextType | undefined>(
  undefined
);

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [currentSession, setCurrentSession] = useState<AnalysisSession | null>(
    null
  );
  const [sessions, setSessions] = useState<AnalysisSession[]>([]);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [tickets, setTickets] = useState<GeneratedTicket[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await analysisSessionsApi.list();
      setSessions(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load sessions');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createSession = useCallback(async (data: CreateAnalysisSession) => {
    setIsLoading(true);
    setError(null);
    try {
      const session = await analysisSessionsApi.create(data);
      setSessions((prev) => [session, ...prev]);
      setCurrentSession(session);
      setMessages([]);
      setTickets([]);
      return session;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create session');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadSession = useCallback(async (sessionId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const [session, msgs, tix] = await Promise.all([
        analysisSessionsApi.get(sessionId),
        analysisSessionsApi.getMessages(sessionId),
        analysisSessionsApi.getTickets(sessionId),
      ]);
      setCurrentSession(session);
      setMessages(msgs);
      setTickets(tix);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load session');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearSession = useCallback(() => {
    setCurrentSession(null);
    setMessages([]);
    setTickets([]);
  }, []);

  const sendMessage = useCallback(
    async (content: string, phase: MessagePhase) => {
      if (!currentSession) throw new Error('No active session');

      const messageData: CreateSessionMessage = {
        session_id: currentSession.id,
        role: 'user',
        content,
        phase,
      };
      const message = await analysisSessionsApi.createMessage(
        currentSession.id,
        messageData
      );
      setMessages((prev) => [...prev, message]);
      return message;
    },
    [currentSession]
  );

  const loadTickets = useCallback(async () => {
    if (!currentSession) return;
    const data = await analysisSessionsApi.getTickets(currentSession.id);
    setTickets(data);
  }, [currentSession]);

  const updateTicket = useCallback(
    async (ticketId: string, data: UpdateGeneratedTicket) => {
      const updated = await generatedTicketsApi.update(ticketId, data);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
    },
    []
  );

  const deleteTicket = useCallback(async (ticketId: string) => {
    await generatedTicketsApi.delete(ticketId);
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
  }, []);

  const value = useMemo(
    () => ({
      currentSession,
      sessions,
      messages,
      tickets,
      isLoading,
      error,
      loadSessions,
      createSession,
      loadSession,
      clearSession,
      sendMessage,
      loadTickets,
      updateTicket,
      deleteTicket,
    }),
    [
      currentSession,
      sessions,
      messages,
      tickets,
      isLoading,
      error,
      loadSessions,
      createSession,
      loadSession,
      clearSession,
      sendMessage,
      loadTickets,
      updateTicket,
      deleteTicket,
    ]
  );

  return (
    <AnalysisContext.Provider value={value}>
      {children}
    </AnalysisContext.Provider>
  );
}

export function useAnalysis() {
  const context = useContext(AnalysisContext);
  if (!context) {
    throw new Error('useAnalysis must be used within AnalysisProvider');
  }
  return context;
}
