import { FormEvent, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api } from '../api/client';
import { UserRole, UserRoleAssignment } from '../types';

interface AdminRoleViewProps {
  onNotify: (msg: string) => void;
}

export function AdminRoleView({ onNotify }: AdminRoleViewProps) {
  const [users, setUsers] = useState<UserRoleAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('Viewer');
  const [department, setDepartment] = useState('NC Emergency Management');
  const [saving, setSaving] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getAdminUsers();
      setUsers(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.upsertAdminUser({
        email,
        displayName,
        role,
        department,
        isActive: true
      });
      onNotify(`Assigned ${role} role to ${email}.`);
      setEmail('');
      setDisplayName('');
      await loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save user role');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRoleChange = async (u: UserRoleAssignment, nextRole: UserRole) => {
    try {
      await api.upsertAdminUser({
        email: u.email,
        displayName: u.displayName,
        role: nextRole,
        department: u.department,
        isActive: u.isActive
      });
      onNotify(`Updated ${u.email} role to ${nextRole}.`);
      await loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  const handleToggleActive = async (u: UserRoleAssignment) => {
    try {
      await api.upsertAdminUser({
        email: u.email,
        displayName: u.displayName,
        role: u.role,
        department: u.department,
        isActive: !u.isActive
      });
      onNotify(`${u.isActive ? 'Deactivated' : 'Reactivated'} ${u.email}.`);
      await loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update user status');
    }
  };

  return (
    <section aria-labelledby="admin-heading" className="panel-stack">
      <div className="section-header-bar">
        <div>
          <h2 id="admin-heading">Role & Access Governance (Admin)</h2>
          <p className="muted">
            Provision Microsoft Entra ID users and control Viewer, Analyst, and Admin RBAC permissions.
          </p>
        </div>
      </div>

      <form className="admin-form-card" onSubmit={(e) => void handleSaveUser(e)}>
        <h3>Provision or Update User Role</h3>
        <div className="filter-bar">
          <label className="filter-field">
            <span>Entra ID / Work Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="planner@ncdps.gov"
            />
          </label>
          <label className="filter-field">
            <span>Display Name</span>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Alex Mercer"
            />
          </label>
          <label className="filter-field">
            <span>Role</span>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="Viewer">Viewer</option>
              <option value="Analyst">Analyst</option>
              <option value="Admin">Admin</option>
            </select>
          </label>
          <label className="filter-field">
            <span>Department</span>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary" disabled={saving}>
            <UserPlus size={15} aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Assign Role'}</span>
          </button>
        </div>
      </form>

      <div className="table-card">
        {loading ? (
          <p className="loading-msg" role="status">Loading role assignments…</p>
        ) : (
          <div className="table-scroll" tabIndex={0} aria-label="Role assignment table">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Email</th>
                  <th scope="col">Department</th>
                  <th scope="col">Assigned Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Quick Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.displayName}</strong></td>
                    <td className="mono small">{u.email}</td>
                    <td>{u.department}</td>
                    <td>
                      <select
                        aria-label={`Role for ${u.displayName}`}
                        value={u.role}
                        onChange={(e) => void handleQuickRoleChange(u, e.target.value as UserRole)}
                      >
                        <option value="Viewer">Viewer</option>
                        <option value="Analyst">Analyst</option>
                        <option value="Admin">Admin</option>
                      </select>
                    </td>
                    <td>
                      <span className={u.isActive ? 'status-chip active' : 'status-chip'}>
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => void handleToggleActive(u)}
                      >
                        {u.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
