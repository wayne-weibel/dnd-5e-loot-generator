/**
 * Transient status/error toast for clipboard feedback.
 */

import type { CopyFeedback } from '../types'

interface CopyToastProps {
  feedback: CopyFeedback
  onDismiss: (id: number) => void
}

/**
 * Renders the copy-feedback toast and reports when its animation ends.
 * @param props Feedback to display and the dismiss handler.
 * @returns The copy toast.
 */
export function CopyToast({ feedback, onDismiss }: CopyToastProps) {
  return (
    <div
      key={feedback.id}
      className={`copy-toast is-${feedback.kind}`}
      role={feedback.kind === 'error' ? 'alert' : 'status'}
      aria-live={feedback.kind === 'error' ? 'assertive' : 'polite'}
      onAnimationEnd={() => onDismiss(feedback.id)}
    >
      {feedback.message}
    </div>
  )
}
