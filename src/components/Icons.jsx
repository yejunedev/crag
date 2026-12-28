function Icon({ children, filled = false }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const HeartIcon = ({ filled }) => (
  <Icon filled={filled}>
    <path d="M12 20.5S3.2 15.4 3.2 9.2A4.7 4.7 0 0 1 12 6.9a4.7 4.7 0 0 1 8.8 2.3c0 6.2-8.8 11.3-8.8 11.3Z" />
  </Icon>
)
export const HomeIcon = ({ filled }) => (
  <Icon filled={filled}>
    <path d="M3.5 10.4 12 3.5l8.5 6.9v10.1h-6v-6h-5v6h-6Z" />
  </Icon>
)
export const TrophyIcon = ({ filled }) => (
  <Icon filled={filled}>
    <path d="M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3.8c0 3 1.2 4.7 3.6 5M17 6h3.2c0 3-1.2 4.7-3.6 5M12 15v5M8 20.5h8" />
  </Icon>
)
export const PlusIcon = () => (
  <Icon>
    <path d="M12 4.5v15M4.5 12h15" />
  </Icon>
)
export const InfoIcon = ({ filled }) => (
  <Icon>
    <circle cx="12" cy="12" r="8.7" fill={filled ? 'currentColor' : 'none'} />
    <path d="M12 11v5M12 7.9v.1" stroke={filled ? '#fff' : 'currentColor'} strokeWidth="2" />
  </Icon>
)
export const MoreIcon = () => (
  <Icon>
    <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="2.6" />
  </Icon>
)
export const PhotoIcon = () => (
  <Icon>
    <path d="M4 5h16v14H4ZM4 16l4.5-4.5 4 4 2.5-2.5 5 5" />
    <circle cx="15.5" cy="9" r="1.2" />
  </Icon>
)
export const CloseIcon = () => (
  <Icon>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
)
