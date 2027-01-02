import { useId, useLayoutEffect, type ReactNode, type RefObject } from 'react'
import { Modal, ModalOverlay } from 'react-aria-components/Modal'
import { Dialog } from 'react-aria-components/Dialog'
import { Button } from 'react-aria-components/Button'
import { IconButton } from './IconButton.tsx'
import { useAct, type Act } from './act.ts'
import './table-modal.css'

type TableModalProps = {
  title: string
  dismiss: () => void
  returnTo: RefObject<HTMLButtonElement | null>
  closeLabel?: string
  children?: ReactNode
  actions?: ReactNode
}

/** The menu stays where it was. Only the top sheet takes input. */
export function TableModal({
  title,
  dismiss,
  returnTo,
  closeLabel,
  children,
  actions
}: TableModalProps) {
  const heading = useId()
  useLayoutEffect(() => {
    const trigger = returnTo.current
    return () => {
      requestAnimationFrame(() => {
        if (trigger?.isConnected) trigger.focus({ preventScroll: true })
      })
    }
  }, [returnTo])
  return (
    <ModalOverlay
      isOpen
      isDismissable
      className="table-shade"
      onOpenChange={open => {
        if (!open) dismiss()
      }}
    >
      <Modal className="table-modal" data-decision={!!actions || undefined}>
        <Dialog
          aria-labelledby={heading}
          role={actions ? 'alertdialog' : 'dialog'}
        >
          <header>
            <h2 id={heading}>{title}</h2>
            {closeLabel && (
              <IconButton
                icon="close"
                autoFocus
                name={closeLabel}
                onPress={dismiss}
              />
            )}
          </header>
          {children && <div className="modal-scroll">{children}</div>}
          {actions && <footer>{actions}</footer>}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

export function ConfirmAction({
  cancel,
  confirm,
  accept,
  ...props
}: Omit<TableModalProps, 'children' | 'actions' | 'closeLabel'> & {
  cancel: string
  confirm: string
  accept: Act
}) {
  const { onPress, isPending } = useAct(accept)
  return (
    <TableModal
      {...props}
      actions={
        <>
          <Button autoFocus isDisabled={isPending} onPress={props.dismiss}>
            {cancel}
          </Button>
          <Button data-costs isDisabled={isPending} onPress={onPress}>
            {confirm}
          </Button>
        </>
      }
    />
  )
}
