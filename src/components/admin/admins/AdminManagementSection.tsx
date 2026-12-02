'use client';

import React from 'react';
import type { AdminItem, AdminRequestItem } from '@/types/admin';
import AddAdminForm from './AddAdminForm';
import AdminListTable from './AdminListTable';
import AdminPendingRequests from './AdminPendingRequests';

interface AdminManagementSectionProps {
  admins: AdminItem[];
  pendingRequests: AdminRequestItem[];
  currentUserEmail?: string;
  isPending: boolean;
  isSuperAdmin: boolean;
  onAddAdmin: (email: string, name?: string) => Promise<boolean>;
  onRemoveAdmin: (admin: AdminItem) => void;
  onApproveRequest: (id: string, email: string) => Promise<void>;
  onRejectRequest: (id: string, email: string) => Promise<void>;
  onRefreshRequests: () => void | Promise<void>;
}

export default function AdminManagementSection({
  admins,
  pendingRequests,
  currentUserEmail,
  isPending,
  isSuperAdmin,
  onAddAdmin,
  onRemoveAdmin,
  onApproveRequest,
  onRejectRequest,
  onRefreshRequests,
}: AdminManagementSectionProps) {
  return (
    <section className="flex flex-col gap-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <AddAdminForm onAddAdmin={onAddAdmin} isPending={isPending} />
        <div className="lg:col-span-2">
          <AdminListTable
            admins={admins}
            currentUserEmail={currentUserEmail}
            onRemoveAdmin={onRemoveAdmin}
            isPending={isPending}
            canManage={isSuperAdmin}
          />
        </div>
        <AdminPendingRequests
          requests={pendingRequests}
          onApprove={onApproveRequest}
          onReject={onRejectRequest}
          onRefresh={onRefreshRequests}
        />
      </div>
    </section>
  );
}
