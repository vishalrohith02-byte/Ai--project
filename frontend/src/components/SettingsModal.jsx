import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function SettingsModal({ open, onClose }) {
  const { user, availableModels, updateSettings } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [role, setRole] = useState(user?.role || '');
  const [groqKey, setGroqKey] = useState('');
  const [preferredModel, setPreferredModel] = useState(user?.preferred_model || 'llama-3.3-70b-versatile');
  const [promptVersion, setPromptVersion] = useState(user?.prompt_version || 'v2');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (open && user) {
      setFullName(user.full_name || '');
      setRole(user.role || '');
      setPreferredModel(user.preferred_model || 'llama-3.3-70b-versatile');
      setPromptVersion(user.prompt_version || 'v2');
      setMsg('');
      setErr('');
      setGroqKey('');
    }
  }, [open, user]);

  if (!open) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const payload = {
        full_name: fullName,
        role,
        preferred_model: preferredModel,
        prompt_version: promptVersion,
      };
      if (groqKey.trim()) {
        payload.groq_api_key = groqKey.trim();
      }
      await updateSettings(payload);
      setGroqKey('');
      setMsg('Settings updated successfully.');
    } catch (error) {
      setErr(error.message || 'Could not update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      await updateSettings({ clear_api_key: true });
      setMsg('Saved personal Groq API key cleared.');
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg glass-card rounded-3xl p-6 shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">AI &amp; Profile Settings</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Configure Groq API access and analyst profile</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 mt-5">
          {msg && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{msg}</span>
            </div>
          )}
          {err && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-medium text-rose-500">
              {err}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Groq API Key
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Status: {user?.groq_api_key_masked || 'Not configured'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="gsk_... (leave blank to keep current)"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              {user?.has_user_api_key && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="btn-secondary !px-3 text-rose-500"
                  title="Remove saved API key"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Stored in your local SQLite profile or loaded from the server&apos;s <code className="text-indigo-500">GROQ_API_KEY</code> environment variable.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Preferred Groq Model</label>
              <select
                value={preferredModel}
                onChange={(e) => setPreferredModel(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {availableModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Prompt Version</label>
              <select
                value={promptVersion}
                onChange={(e) => setPromptVersion(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="v2">v2 (Strict figures + low-sample guard)</option>
                <option value="v1">v1 (Baseline prompt)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Close
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
