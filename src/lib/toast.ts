/** Optional action button shown inside the floating toast (e.g. « Annuler »). */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

export type NotifyFn = (message: string, action?: ToastAction) => void;
