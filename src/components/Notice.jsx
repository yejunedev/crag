export default function Notice({ title, children, actionLabel, onAction }) {
  return (
    <div className="notice">
      <p className="notice-title">{title}</p>
      {children && <p>{children}</p>}
      {onAction && (
        <button type="button" className="text-button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
