// Shared TypeScript types between server and client

export type Role = 'CEO' | 'ADMIN' | 'WAREHOUSE_OPERATIVE';

export type InboundOrderStatus = 'RECEIVED' | 'PROCESSING' | 'FULFILLED';
export type POStatus = 'DRAFT' | 'SENT' | 'CONFIRMED' | 'DELIVERED';
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE';
export type VatCategory = 'VAT_16' | 'VAT_0';

export interface Profile {
  id: string;
  name: string;
  email: string;
  isCeo: boolean;
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  logoUrl?: string;
  kraPin: string;
  phone: string;
  email: string;
  branchName: string;
  createdAt: string;
}

export interface CompanyMembership {
  id: string;
  profileId: string;
  companyId: string;
  role: Role;
  isActive: boolean;
  company?: Company;
  profile?: Profile;
}

export interface RolePermission {
  id: string;
  companyId: string;
  role: Role;
  module: string;
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface Client {
  id: string;
  companyId: string;
  name: string;
  branch?: string;
  kraPin?: string;
  phone?: string;
  email?: string;
  billingAddress?: string;
  paymentTerms?: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  companyId: string;
  name: string;
  contactPerson?: string;
  kraPin?: string;
  phone?: string;
  email?: string;
  address?: string;
  paymentTerms?: string;
  leadTimeDays?: number;
  createdAt: string;
}

export interface PriceItem {
  id: string;
  companyId: string;
  itemName: string;
  uom: string;
  unitPrice: number;
  vatCategory: VatCategory;
  currency: string;
  isActive: boolean;
  createdAt: string;
}

export interface InboundOrderLine {
  id: string;
  orderId: string;
  itemId: string;
  quantity: number;
  uom: string;
  unitPrice: number;
  item?: PriceItem;
}

export interface InboundOrder {
  id: string;
  companyId: string;
  clientId: string;
  orderDate: string;
  status: InboundOrderStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
  client?: Client;
  createdByUser?: Profile;
  lines?: InboundOrderLine[];
}

export interface POLine {
  id: string;
  poId: string;
  itemName: string;
  quantity: number;
  uom: string;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  companyId: string;
  supplierId: string;
  dateRequired: string;
  status: POStatus;
  linkedInboundOrderId?: string;
  notes?: string;
  currency: string;
  createdBy: string;
  createdAt: string;
  supplier?: Supplier;
  createdByUser?: Profile;
  lines?: POLine[];
  grns?: Array<{ id: string; dateReceived: string; loggedByUser?: Profile }>;
}

export interface GRNLine {
  id: string;
  grnId: string;
  itemId: string;
  quantityReceived: number;
}

export interface GRN {
  id: string;
  poId: string;
  companyId: string;
  dateReceived: string;
  notes?: string;
  loggedBy: string;
  createdAt: string;
  po?: PurchaseOrder;
  loggedByUser?: Profile;
  lines?: GRNLine[];
}

export interface StockLevel {
  id: string;
  companyId: string;
  itemId: string;
  quantityOnHand: number;
  updatedAt: string;
  item?: PriceItem;
}

export interface InvoiceLine {
  id: string;
  invoiceId: string;
  itemId: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  vatCategory: VatCategory;
  lineTotal: number;
  vatAmount: number;
  item?: PriceItem;
}

export interface Invoice {
  id: string;
  companyId: string;
  clientId: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: string;
  subtotal: number;
  vatTotal: number;
  grandTotal: number;
  dueDate?: string;
  notes?: string;
  pdfUrl?: string;
  createdBy: string;
  createdAt: string;
  client?: Client;
  createdByUser?: Profile;
  lines?: InvoiceLine[];
}

export interface AuditLog {
  id: string;
  companyId?: string;
  profileId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  entityType: string;
  entityId: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  ipAddress?: string;
  createdAt: string;
  profile?: Profile;
}

export interface ChatterMessage {
  id: string;
  entityType: string;
  entityId: string;
  companyId: string;
  profileId: string;
  message: string;
  createdAt: string;
  profile?: Profile;
}

// API response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  profile: Profile;
  companies: (CompanyMembership & { company: Company })[];
}

// Module names for RBAC
export const MODULES = [
  'companies',
  'employees',
  'clients',
  'suppliers',
  'pricing',
  'inbound_orders',
  'purchase_orders',
  'grns',
  'inventory',
  'invoices',
  'reports',
  'audit_log',
  'role_permissions',
] as const;

export type Module = typeof MODULES[number];

// Default permissions per role
export const DEFAULT_PERMISSIONS: Record<Role, Record<Module, { canView: boolean; canEdit: boolean; canDelete: boolean }>> = {
  CEO: {
    companies: { canView: true, canEdit: true, canDelete: true },
    employees: { canView: true, canEdit: true, canDelete: true },
    clients: { canView: true, canEdit: true, canDelete: true },
    suppliers: { canView: true, canEdit: true, canDelete: true },
    pricing: { canView: true, canEdit: true, canDelete: true },
    inbound_orders: { canView: true, canEdit: true, canDelete: true },
    purchase_orders: { canView: true, canEdit: true, canDelete: true },
    grns: { canView: true, canEdit: true, canDelete: true },
    inventory: { canView: true, canEdit: true, canDelete: true },
    invoices: { canView: true, canEdit: true, canDelete: true },
    reports: { canView: true, canEdit: true, canDelete: true },
    audit_log: { canView: true, canEdit: false, canDelete: false },
    role_permissions: { canView: true, canEdit: true, canDelete: true },
  },
  ADMIN: {
    companies: { canView: true, canEdit: false, canDelete: false },
    employees: { canView: true, canEdit: true, canDelete: false },
    clients: { canView: true, canEdit: true, canDelete: false },
    suppliers: { canView: true, canEdit: true, canDelete: false },
    pricing: { canView: true, canEdit: true, canDelete: false },
    inbound_orders: { canView: true, canEdit: true, canDelete: false },
    purchase_orders: { canView: true, canEdit: true, canDelete: false },
    grns: { canView: true, canEdit: true, canDelete: false },
    inventory: { canView: true, canEdit: true, canDelete: false },
    invoices: { canView: true, canEdit: true, canDelete: false },
    reports: { canView: true, canEdit: false, canDelete: false },
    audit_log: { canView: false, canEdit: false, canDelete: false },
    role_permissions: { canView: false, canEdit: false, canDelete: false },
  },
  WAREHOUSE_OPERATIVE: {
    companies: { canView: false, canEdit: false, canDelete: false },
    employees: { canView: false, canEdit: false, canDelete: false },
    clients: { canView: true, canEdit: false, canDelete: false },
    suppliers: { canView: true, canEdit: false, canDelete: false },
    pricing: { canView: true, canEdit: false, canDelete: false },
    inbound_orders: { canView: true, canEdit: true, canDelete: false },
    purchase_orders: { canView: true, canEdit: true, canDelete: false },
    grns: { canView: true, canEdit: true, canDelete: false },
    inventory: { canView: true, canEdit: false, canDelete: false },
    invoices: { canView: false, canEdit: false, canDelete: false },
    reports: { canView: false, canEdit: false, canDelete: false },
    audit_log: { canView: false, canEdit: false, canDelete: false },
    role_permissions: { canView: false, canEdit: false, canDelete: false },
  },
};
