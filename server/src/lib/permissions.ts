/**
 * Role-based access control.
 *
 * To add a role (e.g. "editor"), add an entry to ROLE_PERMISSIONS and to ROLE_LABELS.
 * To protect a new feature, add a permission string to ALL_PERMISSIONS and require it
 * with `requirePermission('your:permission')`.
 */
export const ALL_PERMISSIONS = [
  'users:manage',
  'settings:manage', // website settings + global SEO settings (critical)
  'analytics:view',
  'homepage:manage',
  'about:manage',
  'destinations:manage',
  'packages:manage',
  'offers:manage',
  'news:manage',
  'gallery:manage',
  'testimonials:manage',
  'contact:manage',
  'media:manage',
  'enquiries:manage',
] as const;
export type Permission = (typeof ALL_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  super_admin: ALL_PERMISSIONS,
  content_admin: [
    'homepage:manage',
    'about:manage',
    'destinations:manage',
    'packages:manage',
    'offers:manage',
    'news:manage',
    'gallery:manage',
    'testimonials:manage',
    'contact:manage',
    'media:manage',
    'enquiries:manage',
  ],
};

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  content_admin: 'Content Administrator',
};

export const isValidRole = (r: string) => r in ROLE_PERMISSIONS;
export const permissionsFor = (role: string): Permission[] => [...(ROLE_PERMISSIONS[role] ?? [])];
export const can = (role: string, p: Permission) => (ROLE_PERMISSIONS[role] ?? []).includes(p);
