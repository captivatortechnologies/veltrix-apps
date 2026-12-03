import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Card (+ Header/Body/Footer)
// ---------------------------------------------------------------------------

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'bordered' | 'elevated'
  padding?: 'none' | 'sm' | 'md' | 'lg'
}
export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  actions?: React.ReactNode
}
export type CardBodyProps = React.HTMLAttributes<HTMLDivElement>
export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'bordered'
}

/** Card — delegates to the platform's real Card at render time. */
export const Card: React.FC<CardProps> = ({ children, style, ...rest }) => {
  const HostCard = getHostUi<React.FC<CardProps>>('Card')
  if (HostCard) return <HostCard style={style} {...rest}>{children}</HostCard>
  return (
    <div style={{ ...fallbackNote, border: '1px solid #d1d5db', borderRadius: 8, overflow: 'hidden', ...style }} {...rest}>
      {children}
    </div>
  )
}
Card.displayName = 'Card'

/** CardHeader — the header section of a Card, with optional trailing actions. */
export const CardHeader: React.FC<CardHeaderProps> = ({ actions, children, style, ...rest }) => {
  const HostCardHeader = getHostUi<React.FC<CardHeaderProps>>('CardHeader')
  if (HostCardHeader) return <HostCardHeader actions={actions} style={style} {...rest}>{children}</HostCardHeader>
  return (
    <div
      style={{
        ...fallbackNote,
        padding: '12px 16px',
        borderBottom: '1px solid #d1d5db',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        ...style,
      }}
      {...rest}
    >
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
      {actions && <div>{actions}</div>}
    </div>
  )
}
CardHeader.displayName = 'CardHeader'

/** CardBody — the main content area of a Card. */
export const CardBody: React.FC<CardBodyProps> = ({ children, style, ...rest }) => {
  const HostCardBody = getHostUi<React.FC<CardBodyProps>>('CardBody')
  if (HostCardBody) return <HostCardBody style={style} {...rest}>{children}</HostCardBody>
  return (
    <div style={{ ...fallbackNote, padding: '12px 16px', ...style }} {...rest}>
      {children}
    </div>
  )
}
CardBody.displayName = 'CardBody'

/** CardFooter — the footer section of a Card, typically for actions. */
export const CardFooter: React.FC<CardFooterProps> = ({ children, style, ...rest }) => {
  const HostCardFooter = getHostUi<React.FC<CardFooterProps>>('CardFooter')
  if (HostCardFooter) return <HostCardFooter style={style} {...rest}>{children}</HostCardFooter>
  return (
    <div style={{ ...fallbackNote, padding: '12px 16px', borderTop: '1px solid #d1d5db', ...style }} {...rest}>
      {children}
    </div>
  )
}
CardFooter.displayName = 'CardFooter'
