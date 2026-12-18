'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CardSession,
  clearSession,
  formatRemaining,
  loadSession,
  saveSession,
} from '../lib/cardClient';

export interface CardGateApi {
  session: CardSession | null;
  open: boolean;
  openModal: () => void;
  closeModal: () => void;
  refresh: () => void;
  logout: () => void;
}

export function useCardGate(): CardGateApi {
  const [session, setSession] = useState<CardSession | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setSession(loadSession());
    const timer = window.setInterval(() => {
      setSession(loadSession());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const openModal = useCallback(() => setOpen(true), []);
  const closeModal = useCallback(() => setOpen(false), []);
  const refresh = useCallback(() => setSession(loadSession()), []);
  const logout = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  return { session, open, openModal, closeModal, refresh, logout };
}

export function CardGateBar({
  session,
  onOpen,
  onLogout,
}: {
  session: CardSession | null;
  onOpen: () => void;
  onLogout: () => void;
}) {
  if (!session) {
    return (
      <button
        onClick={onOpen}
        className="fixed top-3 right-3 z-[100] px-3 py-1.5 rounded-full text-xs font-medium bg-amber-500 text-white shadow-lg hover:bg-amber-600 transition-colors"
      >
        输入卡密解锁下载
      </button>
    );
  }
  return (
    <div className="fixed top-3 right-3 z-[100] flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-green-600 text-white shadow-lg">
      <span>
        已激活 · {session.label} · {formatRemaining(session.exp)}
      </span>
      <button
        onClick={onLogout}
        className="underline underline-offset-2 opacity-80 hover:opacity-100"
      >
        退出
      </button>
    </div>
  );
}

export function CardModal({
  isOpen,
  onClose,
  onActivated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onActivated: () => void;
}) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = code.trim();
    if (!value) {
      setError('请输入卡密');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: value }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        token?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setError(data.error || '激活失败，请检查卡密');
        return;
      }
      const session = saveSession(data.token);
      if (!session) {
        setError('激活数据异常，请重试');
        return;
      }
      setCode('');
      onActivated();
      onClose();
    } catch {
      setError('网络异常，请检查网络后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-800 p-6 shadow-2xl">
        <div className="mb-1 text-lg font-bold text-gray-900 dark:text-gray-100">
          输入卡密激活
        </div>
        <p className="mb-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          在闲鱼下单后获得的卡密填在下方，激活后即可解锁图纸下载与专注模式。
          激活后有效期从此刻开始计算（1 天 / 7 天 / 永久）。
        </p>
        <form onSubmit={handleSubmit}>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={3}
            placeholder="粘贴你的卡密（PD1C. 开头）"
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 p-2 text-xs text-gray-900 dark:text-gray-100 break-all resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
          />
          {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? '激活中…' : '激活'}
            </button>
          </div>
        </form>
        <p className="mt-3 text-[11px] text-gray-400 dark:text-gray-500">
          卡密仅限本人使用，请勿泄露。遇到问题请联系卖家。
        </p>
      </div>
    </div>
  );
}
