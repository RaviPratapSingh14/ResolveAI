import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles, Shield, Save, Check, User as UserIcon, AlertCircle } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Badge } from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { organizationService } from '../../services/organizationService';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../utils/apiError';
import { aiService } from '../../services/aiService';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user, isAdmin, canAccessStaffFeatures, login, token } = useAuth();
  const adminAccess = isAdmin();
  const isStaff = canAccessStaffFeatures();

  const { data: org, isLoading, isError, error } = useQuery({
    queryKey: ['organization-current'],
    queryFn: () => organizationService.getCurrentOrganization(),
  });
  const aiStatusQuery = useQuery({
    queryKey: ['ai-status'], queryFn: () => aiService.status(), enabled: isStaff, retry: false, staleTime: 60_000,
  });

  const [orgName, setOrgName] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (org?.name) {
      setOrgName(org.name);
    }
  }, [org]);

  const updateOrgMutation = useMutation({
    mutationFn: (name: string) => organizationService.updateCurrentOrganization({ name }),
    onSuccess: (updatedOrg) => {
      queryClient.invalidateQueries({ queryKey: ['organization-current'] });
      if (user && token) {
        login(token, { ...user, organizationName: updatedOrg.name });
      }
      setSaveError('');
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2500);
    },
    onError: (err) => {
      setSaveError(getApiErrorMessage(err, 'Failed to save organization settings.'));
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAccess) return;
    if (!orgName.trim() || orgName.trim().length < 2) {
      setSaveError('Organization name must be at least 2 characters.');
      return;
    }
    updateOrgMutation.mutate(orgName.trim());
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Workspace Settings
            </h1>
            {org?.tier && <Badge variant="purple">{org.tier} Plan</Badge>}
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            View your account identity and organization workspace configuration
          </p>
        </div>

        {adminAccess && (
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={updateOrgMutation.isPending}
            leftIcon={isSaved ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          >
            {isSaved ? 'Settings Saved' : 'Save Changes'}
          </Button>
        )}
      </div>

      {(isError || saveError) && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{saveError || getApiErrorMessage(error, 'Failed to load organization details.')}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Account Identity */}
        <Card className="p-6 bg-slate-900/90 border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-accent-violet/20 border border-accent-violet/30 flex items-center justify-center text-accent-violet">
              <UserIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Account Profile</h3>
              <p className="text-xs text-slate-400">Signed-in user identity and permissions</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Full Name" value={user?.fullName || ''} disabled />
            <Input label="Email Address" value={user?.email || ''} disabled />
            <Input label="Assigned Role" value={user?.role || ''} disabled />
          </div>
        </Card>

        {/* Organization Identity */}
        <Card className="p-6 bg-slate-900/90 border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-accent-blue/20 border border-accent-blue/30 flex items-center justify-center text-accent-blue">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Organization Identity &amp; Tenant</h3>
              <p className="text-xs text-slate-400">
                {adminAccess
                  ? 'Manage organization display name and tenant workspace'
                  : 'Tenant workspace details (only organization administrators can edit)'}
              </p>
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="h-16 w-full rounded-xl" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Organization Name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                disabled={!adminAccess}
              />
              <Input
                label="Workspace Slug"
                value={org?.slug || ''}
                disabled
                helperText="Assigned tenant URL prefix"
              />
            </div>
          )}
        </Card>

        {/* AI Configuration notice (Staff Only) */}
        {isStaff && (
          <Card className="p-6 bg-slate-900/90 border-slate-800 space-y-3">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
              <div className="w-8 h-8 rounded-xl bg-accent-violet/20 border border-accent-violet/30 flex items-center justify-center text-accent-violet">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">AI integration</h3>
                <p className="text-xs text-slate-400">Connection status is provided by the backend</p>
              </div>
              {!aiStatusQuery.isLoading && <Badge variant={aiStatusQuery.data?.available ? 'success' : 'warning'} dot>{aiStatusQuery.isError ? 'Status unavailable' : aiStatusQuery.data?.available ? `${aiStatusQuery.data.modelName} available` : aiStatusQuery.data?.configured && aiStatusQuery.data.enabled ? 'Gemini not verified' : 'Fallback mode'}</Badge>}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              API keys and model configuration stay on the backend and are never shown here. Ticket analysis and reply drafts require agent review before they are used; the assistant never sends customer replies automatically.
            </p>
          </Card>
        )}
      </form>
    </div>
  );
};
