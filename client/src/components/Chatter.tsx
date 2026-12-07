import React, { useState, useEffect } from 'react';
import { chatterApi } from '../lib/api';
import { ChatterMessage } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { Send, MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface ChatterProps {
  entityType: string;
  entityId: string;
}

export default function Chatter({ entityType, entityId }: ChatterProps) {
  const [messages, setMessages] = useState<ChatterMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const loadMessages = async () => {
    setIsLoading(true);
    try {
      const { data } = await chatterApi.list(entityType, entityId);
      if (data.success && data.data) {
        setMessages(data.data);
      }
    } catch (err) {
      console.error('Failed to load chatter messages', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (entityId) {
      loadMessages();
    }
  }, [entityType, entityId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    setIsSending(true);
    try {
      const { data } = await chatterApi.post({
        entityType,
        entityId,
        message: newMessage.trim(),
      });
      if (data.success) {
        setNewMessage('');
        loadMessages();
      } else {
        toast.error(data.error || 'Failed to post message');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to post message');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="glass-panel" style={{ borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
        <MessageSquare size={18} style={{ color: 'var(--accent-blue)' }} />
        <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Chatter / History Notes</h3>
      </div>

      {/* Messages list */}
      <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 4 }}>
        {isLoading ? (
          <div className="flex-center" style={{ padding: 12 }}>
            <span className="spinner" />
          </div>
        ) : messages.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', margin: '12px 0' }}>
            No comments yet. Type below to append a note.
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid var(--border)',
              borderRadius: 8, padding: 10
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {msg.profile?.name || 'Unknown'}
                </span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                </span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-primary)', margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>
                {msg.message}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Send form */}
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <input
          type="text"
          className="form-input"
          placeholder="Write a comment or status updates..."
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          disabled={isSending}
          style={{ flex: 1, fontSize: 13 }}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSending || !newMessage.trim()}
          style={{ padding: '0 14px' }}
        >
          {isSending ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Send size={14} />}
        </button>
      </form>
    </div>
  );
}
