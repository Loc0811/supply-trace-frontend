import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { WorkspaceSummary } from '@core/auth/auth.types';
import type { UUID } from '@shared/types/common';
import { NavigationDrawer } from './NavigationDrawer';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspace: WorkspaceSummary | null;
  activeWorkspaceId: UUID | null;
}

export function MobileDrawer({
  isOpen,
  onClose,
  activeWorkspace,
  activeWorkspaceId,
}: MobileDrawerProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[900] md:hidden flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-inverse-surface/60 backdrop-blur-xs"
          />
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'tween', duration: 0.2 }}
            className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between px-4 h-14 border-b border-outline-variant/50">
              <span className="font-manrope font-extrabold text-inverse-surface">Menu</span>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface"
                aria-label="Đóng menu"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavigationDrawer
                activeWorkspace={activeWorkspace}
                activeWorkspaceId={activeWorkspaceId}
                onNavigate={onClose}
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
