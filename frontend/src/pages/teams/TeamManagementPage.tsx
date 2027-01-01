import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, AlertCircle, Shield } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Avatar } from '../../components/common/Avatar';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Skeleton } from '../../components/common/Skeleton';
import { userService } from '../../services/userService';
import type { CreateAgentPayload } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../utils/apiError';

export const TeamManagementPage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const adminAccess = isAdmin();

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'AGENT' | 'ADMIN'>('AGENT');
  const [department, setDepartment] = useState('General Support');
  const [formError, setFormError] = useState('');

  const { data: agents = [], isLoading, isError, error } = useQuery({
    queryKey: ['users-agents'],
    queryFn: () => userService.getAgents(),
  });

  const createAgentMutation = useMutation({
    mutationFn: (payload: CreateAgentPayload) => userService.createAgent(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-agents'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
      setRole('AGENT');
      setDepartment('General Support');
      setFormError('');
      setIsInviteOpen(false);
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Failed to create agent account.'));
    },
  });

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      setFormError('First name, last name, email, and password are required.');
      return;
    }
    if (password.length < 8) {
      setFormError('Temporary password must be at least 8 characters.');
      return;
    }
    setFormError('');
    createAgentMutation.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      password,
      role,
      department,
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Team Management
            </h1>
            <Badge variant="purple">
              {agents.length} Specialists
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            View support team accounts and add agents when you have administrator access
          </p>
        </div>

        {adminAccess && (
          <Button
            variant="primary"
            size="md"
            onClick={() => setIsInviteOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Support Agent
          </Button>
        )}
      </div>

      {isError && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{getApiErrorMessage(error, 'Failed to load team directory.')}</span>
        </div>
      )}

      {/* Team Roster Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : agents.length === 0 ? (
        <Card className="p-8 text-center text-xs text-slate-400">
          No support agents found in this organization.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {agents.map((member, index) => (
            <motion.div key={member.id} initial={reduceMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : Math.min(index * 0.04, 0.2) }}><Card hoverEffect className="p-5 bg-slate-900/90 border-slate-800 space-y-4 hover:border-slate-750 transition-all">
              <div className="flex items-start justify-between">
                <Avatar
                  src={member.avatarUrl}
                  name={member.fullName}
                  size="lg"
                />
                <Badge variant={member.active ? 'success' : 'default'} dot size="sm">
                    {member.active ? 'Active account' : 'Inactive account'}
                </Badge>
              </div>

              <div>
                <h3 className="font-bold text-white text-sm truncate">{member.fullName}</h3>
                <p className="text-[11px] text-accent-violet font-medium flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  {member.role}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">{member.email}</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-850/70 border border-slate-800 text-[11px] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Department:</span>
                  <span className="text-slate-200 font-medium truncate max-w-[120px]">
                    {member.department || 'General Support'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Access Level:</span>
                  <span className="text-accent-blue font-bold">
                    {member.role === 'ADMIN' ? 'Full Admin' : 'Support Ops'}
                  </span>
                </div>
              </div>
            </Card></motion.div>
          ))}
        </div>
      )}

      {/* Create Agent Modal (Admin only) */}
      <Modal
        isOpen={isInviteOpen}
        onClose={() => {
          setIsInviteOpen(false);
          setFormError('');
        }}
        title="Add New Support Agent"
        description="Provision an agent or administrator account inside your organization"
        maxWidth="md"
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="First Name"
              placeholder="Jordan"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
            <Input
              label="Last Name"
              placeholder="Miller"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>

          <Input
            label="Work Email"
            type="email"
            placeholder="jordan@acme.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            label="Temporary Password"
            type="password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Select
            label="Role & Permissions"
            value={role}
            onChange={(e) => setRole(e.target.value as 'AGENT' | 'ADMIN')}
            options={[
              { value: 'AGENT', label: 'Support Agent (Triage & Replies)' },
              { value: 'ADMIN', label: 'Administrator (Full Org Control)' },
            ]}
          />

          <Select
            label="Department Squad"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            options={[
              { value: 'Infrastructure & APIs', label: 'Infrastructure & APIs' },
              { value: 'Finance & Invoicing', label: 'Finance & Invoicing' },
              { value: 'Tier 2 Escalations', label: 'Tier 2 Escalations' },
              { value: 'General Support', label: 'General Support' },
            ]}
          />

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <Button type="button" variant="secondary" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={createAgentMutation.isPending}>
              Create Agent Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
