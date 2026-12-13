import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square, Users } from 'lucide-react';
import { apiFetch } from '../api/client';
import { TRANSLATIONS } from '../i18n/translations';
import { ChatMessage, Language, UserRole } from '../types';

interface ChatPanelProps {
  lang: Language;
  currentId: string;
  currentName: string;
  currentRole: UserRole;
  incomingWsMessage?: ChatMessage | null;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  lang,
  currentId,
  currentName,
  currentRole,
  incomingWsMessage,
}) => {
  const t = TRANSLATIONS[lang];
  const canAccessFleet = currentRole === 'admin' || currentRole === 'rider';

  const [selectedChannel, setSelectedChannel] = useState<'fleet' | string>(
    canAccessFleet ? 'fleet' : currentId
  );
  const [threads, setThreads] = useState<Array<{ id: string; name: string }>>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const isFleetChannel = canAccessFleet && selectedChannel === 'fleet';
  const activeParticipantId = isFleetChannel
    ? 'fleet'
    : canAccessFleet
    ? selectedChannel
    : currentId;
  const activeParticipantName = isFleetChannel
    ? 'Rider Fleet & Admin'
    : threads.find((c) => c.id === activeParticipantId)?.name ?? currentName;

  useEffect(() => {
    if (!canAccessFleet) return;
    apiFetch<{ threads: Array<{ id: string; name: string }> }>('/api/chat/threads')
      .then((res) => setThreads(res.threads))
      .catch(() => {});
  }, [canAccessFleet]);

  useEffect(() => {
    if (!currentId) return;
    const params = new URLSearchParams({
      channelType: isFleetChannel ? 'rider_fleet' : 'direct_support',
      participantId: activeParticipantId,
    });
    apiFetch<{ messages: ChatMessage[] }>(`/api/chat?${params.toString()}`)
      .then((res) => {
        setMessages(res.messages);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load chat.');
      });
  }, [currentId, isFleetChannel, activeParticipantId]);

  useEffect(() => {
    if (!incomingWsMessage) return;
    const matchesChannel = isFleetChannel
      ? incomingWsMessage.channelType === 'rider_fleet'
      : incomingWsMessage.channelType === 'direct_support' &&
        incomingWsMessage.participantId === activeParticipantId;

    if (matchesChannel) {
      setMessages((prev) =>
        prev.some((m) => m.id === incomingWsMessage.id) ? prev : [...prev, incomingWsMessage]
      );
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  }, [incomingWsMessage, isFleetChannel, activeParticipantId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const postChatPayload = async (payload: Record<string, unknown>) => {
    const res = await apiFetch<{ message: ChatMessage }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setMessages((prev) =>
      prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
    );
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const sendTextMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setErrorMsg(null);
    try {
      await postChatPayload({
        channelType: isFleetChannel ? 'rider_fleet' : 'direct_support',
        participantId: activeParticipantId,
        participantName: activeParticipantName,
        messageType: 'text',
        text: trimmed.slice(0, 1000),
      });
      setTextInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const startVoiceRecording = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType, audioBitsPerSecond: 16000 } : { audioBitsPerSecond: 16000 }
      );
      chunksRef.current = [];
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = reader.result as string;
          if (dataUrl.length > 250000) {
            setErrorMsg(
              lang === 'ur'
                ? 'وائس میسج بہت لمبا ہے، براہ کرم 20 سیکنڈ سے کم رکھیں۔'
                : 'Voice note is too large. Please keep it under 20 seconds.'
            );
            return;
          }
          try {
            await postChatPayload({
              channelType: isFleetChannel ? 'rider_fleet' : 'direct_support',
              participantId: activeParticipantId,
              participantName: activeParticipantName,
              messageType: 'voice',
              text: lang === 'ur' ? 'وائس میسج' : 'Voice message',
              audioDataUrl: dataUrl,
              audioDurationSec: Math.max(1, recordSeconds),
            });
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to send voice note.');
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 24) {
            recorder.stop();
            setRecording(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg(
        lang === 'ur'
          ? 'مائیکروفون کی اجازت نہیں ملی۔ براہ کرم براؤزر سیٹنگ چیک کریں۔'
          : 'Microphone access denied. Please allow microphone permission to send voice notes.'
      );
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col h-[480px] sm:h-[520px]">
      <div className="px-3.5 sm:px-4 py-3 bg-[#22A84A] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 shrink-0" />
          <span className="font-semibold text-xs sm:text-sm truncate">
            {isFleetChannel ? t.riderFleetChannel : t.customerSupportChannel}
          </span>
        </div>

        {canAccessFleet && (
          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            className="text-xs bg-white text-slate-900 rounded-lg px-2.5 py-1.5 font-semibold outline-none max-w-full"
          >
            <option value="fleet">{t.riderFleetChannel}</option>
            {threads.map((cust) => (
              <option key={cust.id} value={cust.id}>
                {lang === 'ur' ? `کسٹمر: ${cust.name}` : `Customer: ${cust.name}`}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-slate-50">
        {messages.length === 0 && (
          <div className="h-full flex items-center justify-center text-center text-sm text-slate-500 px-6">
            {lang === 'ur'
              ? 'ابھی تک کوئی پیغام نہیں۔ نیچے ٹائپ کریں یا وائس میسج بھیجیں۔'
              : 'No messages yet. Type a message or record a voice note below.'}
          </div>
        )}

        {messages.map((msg) => {
          const isMine = msg.senderId === currentId;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-1 px-1">
                <span className="font-semibold text-slate-700">{msg.senderName}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{msg.senderRole}</span>
              </div>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-2xs ${
                  isMine
                    ? 'bg-[#22A84A] text-white rounded-br-xs'
                    : 'bg-white text-slate-900 border border-slate-200 rounded-bl-xs'
                }`}
              >
                {msg.messageType === 'voice' && msg.audioDataUrl ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium opacity-90">
                      {lang === 'ur' ? 'وائس میسج' : 'Voice Note'} ({msg.audioDurationSec ?? 1}s)
                    </p>
                    <audio controls src={msg.audioDataUrl} className="h-8 w-48 sm:w-56 max-w-full" />
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={sendTextMessage}
        className="p-2.5 sm:p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={recording ? stopVoiceRecording : startVoiceRecording}
          className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer shrink-0 min-h-[42px] ${
            recording
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
          title={recording ? t.voiceRecordStop : t.voiceRecordStart}
        >
          {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span className="hidden sm:inline">
            {recording ? `${recordSeconds}s` : t.voiceRecordStart}
          </span>
          {recording && <span className="sm:hidden">{recordSeconds}s</span>}
        </button>

        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder={t.chatPlaceholder}
          disabled={recording}
          className="flex-1 min-w-0 bg-slate-100 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
        />

        <button
          type="submit"
          disabled={!textInput.trim() || sending || recording}
          className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#22A84A] text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 transition cursor-pointer shrink-0 min-h-[42px]"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{t.sendMessage}</span>
        </button>
      </form>
    </div>
  );
};
