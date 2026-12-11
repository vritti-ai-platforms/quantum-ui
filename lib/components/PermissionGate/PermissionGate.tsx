import { Lock, LockKeyhole } from 'lucide-react';
import type React from 'react';
import { createContext, useContext } from 'react';
import { cn } from '../../../shadcn/utils';

export type PermissionLockReason = 'UPGRADE' | 'RESTRICTED' | 'SETUP';

export interface PermissionGateResult {
  granted: boolean;
  locked: boolean;
  available: boolean;
  reason: PermissionLockReason | null;
  lockTip: string | null;
  lockTitle: string | null;
  lockDescription: string | null;
}

export type PermissionGateFn = (code: string) => PermissionGateResult;

const ALLOW: PermissionGateResult = Object.freeze({
  granted: true,
  locked: false,
  available: true,
  reason: null,
  lockTip: null,
  lockTitle: null,
  lockDescription: null,
});

const ALLOW_GATE: PermissionGateFn = () => ALLOW;

// Versioned with the result's shape, so a federated remote on an older quantum-ui never reads results it cannot render
const GATE_CONTEXT_KEY = Symbol.for('@vritti/quantum-ui/PermissionGate@0.8');
type GateRegistry = { [GATE_CONTEXT_KEY]?: React.Context<PermissionGateFn | null> };
const registry = globalThis as GateRegistry;
registry[GATE_CONTEXT_KEY] ??= createContext<PermissionGateFn | null>(null);
const PermissionGateContext = registry[GATE_CONTEXT_KEY];

export const PermissionGateProvider = PermissionGateContext.Provider;

// The raw gate for mapping over collections; ALLOW-everything when no provider is mounted
export function usePermissionGate(): PermissionGateFn {
  return useContext(PermissionGateContext) ?? ALLOW_GATE;
}

// Total: no provider / no code resolves to ALLOW, so callers never branch on null
function resolvePermission(gate: PermissionGateFn | null, code?: string): PermissionGateResult {
  return code && gate ? gate(code) : ALLOW;
}

// Resolves one permission code through the host's gate
export function usePermission(code?: string): PermissionGateResult {
  return resolvePermission(useContext(PermissionGateContext), code);
}

// True when any code resolves to granted (locked still counts); omitted or empty list is true
export function useAnyPermissionGranted(codes?: readonly string[]): boolean {
  const gate = useContext(PermissionGateContext);
  if (!codes || codes.length === 0) return true;
  return codes.some((code) => resolvePermission(gate, code).granted);
}

// The lock symbol for a locked control — an upgrade lock in warning, a restriction a red keyhole, a setup lock red
export const PermissionLockIcon: React.FC<{ reason: PermissionLockReason | null; className?: string }> = ({
  reason,
  className,
}) => {
  switch (reason) {
    case 'RESTRICTED':
      return <LockKeyhole className={cn('text-destructive-ink', className)} />;
    case 'SETUP':
      return <Lock className={cn('text-destructive-ink', className)} />;
    default:
      return <Lock className={cn('text-warning-ink', className)} />;
  }
};

// The tooltip of a locked control: the host's words, else a neutral one
export function lockedTip(gate: Pick<PermissionGateResult, 'lockTip'>): string {
  return gate.lockTip ?? 'Not available';
}

// The heading and sentence of a blocked page: the host's words, else neutral ones for a missing grant or a lock
function lockMessages(result: PermissionGateResult): { title: string; tip: string } {
  if (!result.granted) {
    return {
      title: result.lockTitle ?? 'No access',
      tip: result.lockDescription ?? "You don't have permission to access this.",
    };
  }
  return {
    title: result.lockTitle ?? 'Not available',
    tip: result.lockDescription ?? result.lockTip ?? 'This is not available.',
  };
}

export interface PermissionGateProps {
  permission?: string;
  children: React.ReactNode;
  fallback?: React.ReactNode | ((result: PermissionGateResult & { title: string; tip: string }) => React.ReactNode);
}

// Default fallback — a centered lock panel with the blocked page's message
const DefaultLockFallback: React.FC<{ result: PermissionGateResult }> = ({ result }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
    <PermissionLockIcon reason={result.reason} className="size-10" />
    <p className="max-w-sm text-sm text-muted-foreground">{lockMessages(result).tip}</p>
  </div>
);

// Gates a subtree by permission code: children mount only when granted AND unlocked, else renders `fallback`
export const PermissionGate: React.FC<PermissionGateProps> = ({ permission, children, fallback }) => {
  const result = usePermission(permission);
  if (result.available) return <>{children}</>;
  if (fallback !== undefined)
    return <>{typeof fallback === 'function' ? fallback({ ...result, ...lockMessages(result) }) : fallback}</>;
  return <DefaultLockFallback result={result} />;
};
