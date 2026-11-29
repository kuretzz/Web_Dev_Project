import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function StaffManagerModal({ isOpen, onClose }) {
  const [staffList, setStaffList] = useState([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadStaff = async () => {
    try {
      const { data } = await api.get('/auth/staff');
      setStaffList(data.data || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load staff accounts.',
      });
    }
  };

  useEffect(() => {
    if (isOpen) {
      setFeedback({ type: '', message: '' });
      loadStaff();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePromoteStaff = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    setLoading(true);

    try {
      const { data } = await api.post('/auth/staff', { email });
      setEmail('');
      setFeedback({
        type: 'success',
        message: `${data.data?.full_name || 'User'} is now a Staff Admin.`,
      });
      await loadStaff();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not promote user to staff admin.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (staff) => {
    try {
      await api.patch(`/auth/staff/${staff.id}/status`, {
        is_active: !staff.is_active,
      });
      await loadStaff();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update status.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl border border-stone-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-stone-800">Staff Admin Management</h2>
            <p className="text-xs text-stone-500">
              Enter a registered user&apos;s email to grant Staff Admin access. No password needed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 text-lg font-bold"
          >
            ✕
          </button>
        </div>

        {feedback.message && (
          <div
            className={`mb-4 rounded-lg px-3 py-2 text-sm border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <form onSubmit={handlePromoteStaff} className="flex gap-2 mb-6">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter already-registered user email"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <button
            type="submit"
            disabled={loading}
            className="shrink-0 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold transition"
          >
            {loading ? 'Promoting...' : 'Grant Staff Access'}
          </button>
        </form>

        <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl">
          {staffList.length === 0 ? (
            <p className="p-4 text-sm text-stone-500 text-center">No staff admins yet.</p>
          ) : (
            staffList.map((staff) => (
              <div
                key={staff.id}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-stone-800">{staff.full_name}</p>
                  <p className="text-xs text-stone-500">{staff.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      staff.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {staff.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(staff)}
                    className="text-xs font-semibold text-stone-700 hover:text-emerald-700 underline"
                  >
                    {staff.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}