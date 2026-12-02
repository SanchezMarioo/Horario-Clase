export type AdminItem = {
  id: string;
  email: string;
  name: string | null;
  addedBy: string | null;
  createdAt: string;
  isSuper?: boolean;
  isEnvSuperadmin?: boolean;
};

export type AdminRequestItem = {
  id: string;
  userEmail: string;
  userName: string | null;
  reason: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type MyAdminRequestStatus = {
  status: string;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
};
