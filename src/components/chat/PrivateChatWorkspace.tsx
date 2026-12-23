'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Eraser,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  createChatRepository,
  type PrivateChatMessage,
  type PrivateChatThread,
  type SearchedChatUser,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

function getPeerInfo(thread: PrivateChatThread, currentUserId: string) {
  const isRequester = thread.requesterId === currentUserId;
  return {
    name: isRequester ? thread.recipientName : thread.requesterName,
    email: isRequester ? thread.recipientEmail : thread.requesterEmail,
    isRequester,
  };
}

function formatExpiryRemaining(expiresAtIso: string) {
  const diffMs = new Date(expiresAtIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export function PrivateChatWorkspace({
  userId,
  initialThreads,
}: {
  userId: string;
  initialThreads: PrivateChatThread[];
}) {
  const [threads, setThreads] = useState<PrivateChatThread[]>(initialThreads);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    () =>
      initialThreads.find((t) => t.status === 'accepted')?.id ??
      initialThreads[0]?.id ??
      null
  );
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const [messages, setMessages] = useState<PrivateChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  const [searchEmail, setSearchEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<SearchedChatUser | null>(
    null
  );
  const [searchNotFound, setSearchNotFound] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) ?? null,
    [threads, selectedThreadId]
  );

  const incomingRequests = useMemo(
    () =>
      threads.filter(
        (t) => t.status === 'pending' && t.recipientId === userId
      ),
    [threads, userId]
  );

  async function refreshThreads() {
    const supabase = createBrowserSupabaseClient();
    const repo = createChatRepository(supabase);
    const res = await repo.listThreads();
    if (res.ok) {
      setThreads(res.data);
    }
  }

  async function loadMessages(threadId: string) {
    setLoadingMessages(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createChatRepository(supabase);
      const res = await repo.listMessages(threadId);
      if (res.ok) {
        setMessages(res.data);
      } else {
        setErrorMessage(res.error.message);
      }
    } finally {
      setLoadingMessages(false);
    }
  }

  useEffect(() => {
    if (!selectedThread || selectedThread.status !== 'accepted') {
      setMessages([]);
      return;
    }
    loadMessages(selectedThread.id);
  }, [selectedThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Realtime subscription for live messages & thread updates
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`private-chat-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_chat_threads' },
        () => {
          refreshThreads();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_chat_messages' },
        (payload) => {
          if (!selectedThreadId) return;
          if (payload.eventType === 'INSERT') {
            const row = payload.new as {
              id: string;
              thread_id: string;
              sender_id: string;
              body: string;
              created_at: string;
              expires_at: string;
            };
            if (row.thread_id === selectedThreadId) {
              setMessages((prev) => {
                if (prev.some((m) => m.id === row.id)) return prev;
                return [
                  ...prev,
                  {
                    id: row.id,
                    threadId: row.thread_id,
                    senderId: row.sender_id,
                    body: row.body,
                    createdAt: row.created_at,
                    expiresAt: row.expires_at,
                  },
                ];
              });
            }
          } else if (payload.eventType === 'DELETE') {
            loadMessages(selectedThreadId);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, selectedThreadId]);

  async function handleSearchUser(e: React.FormEvent) {
    e.preventDefault();
    if (!searchEmail.trim()) return;
    setSearching(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setSearchResult(null);
    setSearchNotFound(false);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createChatRepository(supabase);
      const res = await repo.searchUserByEmail(searchEmail.trim());
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      if (!res.data) {
        setSearchNotFound(true);
      } else {
        setSearchResult(res.data);
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleSendChatRequest(targetUserId: string) {
    setSendingRequest(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const existing = threads.find(
        (t) => t.requesterId === targetUserId || t.recipientId === targetUserId
      );
      if (existing) {
        setSelectedThreadId(existing.id);
        setMobileShowChat(true);
        setSearchResult(null);
        setSearchEmail('');
        return;
      }

      const supabase = createBrowserSupabaseClient();
      const repo = createChatRepository(supabase);
      const res = await repo.sendChatRequest(userId, targetUserId);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setSearchResult(null);
      setSearchEmail('');
      setStatusMessage('Chat request sent! Waiting for your friend to accept.');
      await refreshThreads();
      setSelectedThreadId(res.data.id);
      setMobileShowChat(true);
    } finally {
      setSendingRequest(false);
    }
  }

  async function handleRespond(threadId: string, accept: boolean) {
    setErrorMessage(null);
    setStatusMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createChatRepository(supabase);
    const res = await repo.respondToChatRequest(threadId, accept);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    await refreshThreads();
    if (accept) {
      setSelectedThreadId(threadId);
      setMobileShowChat(true);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedThread || !messageText.trim()) return;
    setSendingMessage(true);
    setErrorMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const repo = createChatRepository(supabase);
      const res = await repo.sendMessage(userId, {
        threadId: selectedThread.id,
        body: messageText.trim(),
      });
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      setMessageText('');
      setMessages((prev) =>
        prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
      );
    } finally {
      setSendingMessage(false);
    }
  }

  async function handleClearMessages() {
    if (!selectedThread) return;
    if (
      !window.confirm(
        'Permanently delete all messages in this chat from the database?'
      )
    ) {
      return;
    }
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createChatRepository(supabase);
    const res = await repo.clearChatMessages(selectedThread.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setMessages([]);
    setStatusMessage('All messages permanently deleted from database.');
  }

  async function handleDeleteThread() {
    if (!selectedThread) return;
    if (
      !window.confirm(
        'Completely delete this chat and all messages from the database?'
      )
    ) {
      return;
    }
    setErrorMessage(null);
    const supabase = createBrowserSupabaseClient();
    const repo = createChatRepository(supabase);
    const res = await repo.deleteThread(selectedThread.id);
    if (!res.ok) {
      setErrorMessage(res.error.message);
      return;
    }
    setMessages([]);
    setSelectedThreadId(null);
    setMobileShowChat(false);
    setStatusMessage('Chat thread deleted completely from database.');
    await refreshThreads();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
            Private Chat
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-foreground-secondary">
            <Clock className="h-3.5 w-3.5 text-accent" />
            <span>
              Search friends by email, send a request, and chat privately.
              Messages auto-delete from the database after 24 hours.
            </span>
          </p>
        </div>
      </div>

      {/* Email Search Bar */}
      <Card className="p-4">
        <form
          onSubmit={handleSearchUser}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="email"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Search friend by email (e.g. friend@gmail.com)"
              className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm text-foreground placeholder:text-muted"
              required
            />
          </div>
          <Button type="submit" loading={searching}>
            <Search className="h-4 w-4" />
            <span>Find User</span>
          </Button>
        </form>

        {searchNotFound ? (
          <p className="mt-3 text-xs text-foreground-secondary">
            No registered Disciplo user found with that email. Ask your friend to
            sign in first.
          </p>
        ) : null}

        {searchResult ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent-subtle/40 p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {searchResult.displayName}
              </p>
              <p className="truncate text-xs text-foreground-secondary">
                {searchResult.email}
              </p>
            </div>
            <Button
              size="sm"
              loading={sendingRequest}
              onClick={() => handleSendChatRequest(searchResult.userId)}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Send Chat Request</span>
            </Button>
          </div>
        ) : null}
      </Card>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
      {statusMessage ? <Alert tone="success">{statusMessage}</Alert> : null}

      {/* Incoming Requests */}
      {incomingRequests.length > 0 ? (
        <Card className="space-y-2.5 border-accent/25 p-4">
          <p className="text-[13px] font-semibold text-accent">
            Incoming Chat Requests ({incomingRequests.length})
          </p>
          {incomingRequests.map((req) => (
            <div
              key={req.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-muted/50 p-3 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-medium text-foreground">
                  {req.requesterName}
                </p>
                <p className="text-xs text-foreground-secondary">
                  {req.requesterEmail}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => handleRespond(req.id, true)}>
                  <Check className="h-3.5 w-3.5" />
                  <span>Accept</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleRespond(req.id, false)}
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Decline</span>
                </Button>
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {/* Chat Layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Threads List */}
        <Card
          className={`p-3 lg:col-span-4 ${
            mobileShowChat ? 'hidden lg:block' : 'block'
          }`}
        >
          <p className="px-2 pb-2 text-[13px] font-semibold text-foreground-secondary">
            Chats ({threads.length})
          </p>
          {threads.length === 0 ? (
            <div className="px-2 py-8 text-center text-xs text-foreground-secondary">
              Search a friend&apos;s email above to start a private chat.
            </div>
          ) : (
            <div className="space-y-1">
              {threads.map((thread) => {
                const peer = getPeerInfo(thread, userId);
                const active = thread.id === selectedThreadId;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      setSelectedThreadId(thread.id);
                      setMobileShowChat(true);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-accent-subtle text-accent'
                        : 'hover:bg-surface-muted text-foreground'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {peer.name}
                      </p>
                      <p className="truncate text-[11px] text-muted">
                        {peer.email}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        thread.status === 'accepted'
                          ? 'bg-success-subtle text-success'
                          : thread.status === 'declined'
                            ? 'bg-danger-subtle text-danger'
                            : 'bg-warning-subtle text-warning'
                      }`}
                    >
                      {thread.status}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Active Chat Panel */}
        <Card
          className={`flex h-[62vh] min-h-[400px] flex-col p-0 lg:col-span-8 ${
            mobileShowChat ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedThread ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <MessageCircle className="h-8 w-8 text-muted" />
              <p className="mt-3 text-sm font-medium text-foreground">
                Select a conversation
              </p>
              <p className="mt-1 text-xs text-foreground-secondary">
                All messages auto-delete after 24 hours, or you can delete them
                anytime.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="rounded-lg p-1.5 text-foreground-secondary hover:bg-surface-muted lg:hidden"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {getPeerInfo(selectedThread, userId).name}
                    </p>
                    <p className="flex items-center gap-1 truncate text-[11px] text-muted">
                      <ShieldCheck className="h-3 w-3 text-success" />
                      <span>24h auto-delete enabled</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {selectedThread.status === 'accepted' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleClearMessages}
                      title="Delete all messages from database"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Clear</span>
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={handleDeleteThread}
                    title="Delete entire chat from database"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Delete Chat</span>
                  </Button>
                </div>
              </div>

              {/* Messages Body */}
              {selectedThread.status !== 'accepted' ? (
                <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-foreground-secondary">
                  {selectedThread.status === 'pending'
                    ? selectedThread.requesterId === userId
                      ? 'Waiting for your friend to accept this chat request.'
                      : 'Accept the chat request above to start messaging.'
                    : 'This chat request was declined.'}
                </div>
              ) : (
                <>
                  <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                    {loadingMessages ? (
                      <p className="text-center text-xs text-muted">
                        Loading messages...
                      </p>
                    ) : messages.length === 0 ? (
                      <p className="py-10 text-center text-xs text-foreground-secondary">
                        No active messages. Say hello — messages auto-delete in
                        24 hours.
                      </p>
                    ) : (
                      messages.map((msg) => {
                        const isMine = msg.senderId === userId;
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${
                              isMine ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            <div
                              className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                                isMine
                                  ? 'bg-accent text-accent-foreground'
                                  : 'border border-border bg-surface-muted text-foreground'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">
                                {msg.body}
                              </p>
                              <p
                                className={`mt-1 text-[11px] ${
                                  isMine
                                    ? 'text-accent-foreground/75'
                                    : 'text-muted'
                                }`}
                              >
                                {formatExpiryRemaining(msg.expiresAt)}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Message Input */}
                  <form
                    onSubmit={handleSendMessage}
                    className="flex items-center gap-2 border-t border-border p-3"
                  >
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder="Write a private message..."
                      maxLength={2000}
                      className="h-10 flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted"
                    />
                    <Button type="submit" loading={sendingMessage}>
                      <Send className="h-4 w-4" />
                      <span className="hidden sm:inline">Send</span>
                    </Button>
                  </form>
                </>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
