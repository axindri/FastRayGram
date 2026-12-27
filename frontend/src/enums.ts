export const BannerColor = { Danger: "danger", Warning: "warning", Info: "info", Accent: "accent" } as const;
export type BannerColor = (typeof BannerColor)[keyof typeof BannerColor];

export const NavSection = { Main: "main", Admin: "admin", Settings: "settings" } as const;
export type NavSection = (typeof NavSection)[keyof typeof NavSection];

export const ThemeMode = { Light: "light", Dark: "dark", System: "system" } as const;
export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode];

export const UserRole = { User: "user", Admin: "admin", Superuser: "superuser" } as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];
export const EditableUserRole = { User: UserRole.User, Admin: UserRole.Admin } as const;
export type EditableUserRole = (typeof EditableUserRole)[keyof typeof EditableUserRole];

export const InvoiceStatus = { Pending: "pending", Processing: "processing", Paid: "paid", Cancelled: "cancelled" } as const;
export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];

export const PaymentSearchField = { InvoiceId: "invoiceId", Id: "id", Username: "username" } as const;
export type PaymentSearchField = (typeof PaymentSearchField)[keyof typeof PaymentSearchField];

export const ProfileResultStatus = {
  Success: "success", Error: "error", Forbidden: "403", NotFound: "404", ServerError: "500", Info: "info", Warning: "warning",
} as const;
export type ProfileResultStatus = (typeof ProfileResultStatus)[keyof typeof ProfileResultStatus];

export const AccessLevel = { User: "user", Admin: "admin" } as const;
export type AccessLevel = (typeof AccessLevel)[keyof typeof AccessLevel];

export const RecipientMode = { User: "user", All: "all" } as const;
export type RecipientMode = (typeof RecipientMode)[keyof typeof RecipientMode];

export const RegistrationContactMode = { Telegram: "telegram", Contact: "contact" } as const;
export type RegistrationContactMode = (typeof RegistrationContactMode)[keyof typeof RegistrationContactMode];

export const SeasonalMode = { Auto: "auto", Winter: "winter", Off: "off" } as const;
export type SeasonalMode = (typeof SeasonalMode)[keyof typeof SeasonalMode];

export const AppPlatform = { All: "all", Android: "android", IOS: "ios", MacOS: "macos", Windows: "windows", Linux: "linux" } as const;
export type AppPlatform = (typeof AppPlatform)[keyof typeof AppPlatform];

export const CopyMethod = { Clipboard: "clipboard", ExecCommand: "execCommand", Share: "share" } as const;
export type CopyMethod = (typeof CopyMethod)[keyof typeof CopyMethod];

export const ListViewMode = { Table: "table", Cards: "cards" } as const;
export type ListViewMode = (typeof ListViewMode)[keyof typeof ListViewMode];

export const FeedTab = { Profile: "profile", App: "app" } as const;
export type FeedTab = (typeof FeedTab)[keyof typeof FeedTab];

export const UserAction = { Role: "role", Mark: "mark", Telegram: "telegram", Refresh: "refresh", Delete: "delete", Unlink: "unlink" } as const;
export type UserAction = (typeof UserAction)[keyof typeof UserAction];

export const ExpiryBadgeColor = { Success: "success", Error: "error", Default: "default", Unlimited: "unlimited" } as const;
export type ExpiryBadgeColor = (typeof ExpiryBadgeColor)[keyof typeof ExpiryBadgeColor];

export const UserSearchMatch = { Id: "id", Username: "username" } as const;
export type UserSearchMatch = (typeof UserSearchMatch)[keyof typeof UserSearchMatch];
export const UserEditMode = { None: "none", Role: "role", Mark: "mark", Telegram: "telegram" } as const;
export type UserEditMode = (typeof UserEditMode)[keyof typeof UserEditMode];
export const UserConfirmation = { Reset: "reset", Delete: "delete", Refresh: "refresh", Unlink: "unlink" } as const;
export type UserConfirmation = (typeof UserConfirmation)[keyof typeof UserConfirmation];
