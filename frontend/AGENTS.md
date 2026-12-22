# Frontend Architecture and UI

Based on [shadcn/ui](https://ui.shadcn.com/) and [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md). These guidelines are adapted to FastRayGram and apply to interface design, implementation, and review.

## Structure and Dependencies

```text
frontend/src/
  features/
    accounts/          # accounts, authentication, registration
    billing/           # invoices, payments, hosting
    notifications/     # messages and delivery settings
    security/          # challenges, Telegram
    subscriptions/     # subscription operations and 3x-ui
    system/            # configuration, statuses, banners
  shared/api/client.ts # shared HTTP client, authorization, errors, JWT renewal
  pages/               # route-level page composition
  components/          # shared application components
    ui/                # local shadcn/ui primitives
  hooks/               # reusable hooks
  providers/           # global context
  layouts/             # application layout
  lib/                 # themes, design tokens, cn
  utils/               # shared pure functions
  types.ts             # shared API contracts and presentation types
```

- The stack consists of React 19, TypeScript, Vite, Tailwind CSS 4, shadcn new-york, Radix UI, selected Base UI components (Combobox), Lucide, and Sonner. Review `components.json`, `package.json`, and the installed source before making changes.
- Build artifacts belong in `frontend/dist/`. The frontend Dockerfile serves those artifacts through the nginx configuration in `deploy/nginx/`.
- Pages compose interface blocks and manage their route state. Place API calls and business rules in `features/<domain>/api.ts` and `model.ts`. Use `request` from `shared/api/client.ts` for API calls with shared token and error handling. New domain types may live alongside the domain API. Shared contracts belong in `types.ts`.
- Use the `@/` alias. UI primitives must remain independent of business logic, routing, and API calls. Domain modules must not import pages. Implement recurring blocks through composition and typed props for roles, available actions, status, and data.
- Preserve existing routes, API contracts, field constraints, and roles. Pages must handle current API states, including errors and missing data.

## shadcn/ui

- Start by reviewing the available `components/ui` and existing `SectionCard`, `PageShell`, `ResponsiveDataList`, `PaginatedList`, `AsyncListState`, `SearchInputGroup`, `ConfirmationContent`, and `RequestError` components. When a new primitive is needed, run `npx shadcn@latest docs <component>`, read its documentation, and install it using the CLI. Preview updates to installed components using `add --dry-run` and `add --diff`.
- Use available `variant` and `size` options. Compose cards using CardHeader, CardTitle, CardDescription, CardContent, CardFooter, and CardAction. Compose tabs using TabsList, TabsTrigger, and TabsContent. Build select lists and menus with their corresponding Group and Item components. Use tables on large screens and cards on mobile, preserving the same available operations.
- Compose forms with FieldGroup, Field, FieldLabel, FieldDescription, and FieldError. Use `data-invalid` and `aria-invalid` for invalid fields. Place InputGroupButton and InputGroupAddon inside InputGroup alongside InputGroupInput. Use ToggleGroup for small sets of options.
- Use Button for actions, with `data-icon="inline-start"` or `inline-end` on icons. Show loading with Spinner and `disabled`. Let standard components control icon dimensions. Use AvatarFallback, Badge, Alert, Empty, Separator, Skeleton, and Sonner.
- Use Popover for hints that open on click, Dialog for modal actions, Sheet for side-panel details, and AlertDialog for confirmations. Every Dialog and Sheet must include an accessible Title. Radix components support `asChild`, and Base UI supports `render`. Check the local source. Ensure keyboard access and restore focus appropriately.
- PageShell and AppLayout control shared page widths and spacing. Use `index.css` and semantic tokens for colors, radii, and typography. Use `cn()`, `gap-*`, `size-*`, `truncate`, and `min-w-0`. Avoid manual overrides of colors, z-index, and standard control dimensions.

## Web Interface Guidelines

- Semantics and accessibility. Provide accessible names for icon-only buttons, associated labels for fields, alt text for meaningful images, `aria-hidden` for decorative icons, and accessible announcements of asynchronous updates. Use buttons for actions and links or Link for navigation. Maintain a logical heading hierarchy and a skip link to the main content. Support keyboard interaction, visible focus, Escape, and predictable focus order.
- Forms. Use appropriate `name`, `type`, `inputMode`, and `autocomplete` attributes. Allow pasting and disable spellcheck for names and codes. Show errors next to fields, preserve entered values, and focus the first invalid field. Prevent duplicate submissions while a request is pending and show Spinner. Warn before navigating away from unsaved changes when appropriate.
- States. Show loading, empty, error, and retry states. Synchronize filters, pagination, and active tabs with the URL when this helps restore state. Ignore stale asynchronous responses. Destructive operations require confirmation or an undo option.
- Responsive layout. Use flex and grid, wrapping, `min-w-0`, `truncate`, and `break-words`. Check long names and text at narrow and wide viewport sizes. Account for safe areas, touch targets, `touch-action: manipulation`, and `overscroll-behavior: contain` in modal panels. Preserve zoom controls and essential functionality on mobile.
- Performance. Paginate or virtualize large lists and avoid loading every page unnecessarily. Avoid DOM measurements during render. Specify image dimensions and use lazy loading below the fold. Honor `prefers-reduced-motion` and animate `transform`, `opacity`, or explicitly listed properties. Avoid `transition: all`.
- Visual consistency. Use the shared theme, semantic colors, status Badge components, standard spacing, and hover, focus, and active states. Verify light and dark modes and `color-scheme`. Format currency, dates, and numbers through `Intl` and existing utilities, accounting for Moscow time. Use `tabular-nums` in numeric columns.
- Copy. Keep text short, specific, and in the interface language. Use the ellipsis `…` in loading states, clear action labels, and understandable error reasons. Respect Russian-language conventions, existing product names, and identifiers.

## Verification

- Run `npm run build` and `npm run lint` from `frontend/`.
- When modifying the visual interface, verify the affected route in a browser at mobile and desktop widths in both themes. Check keyboard navigation, horizontal overflow, console errors, and the actual user workflow. Explicitly report anything that could not be verified.
- During reviews, identify the exact `file:line` location and the fix. Add new components, decorative copy, or libraries only when functionally necessary.
