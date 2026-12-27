function Svg({ size = 18, strokeWidth = 1.8, children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function MailIcon({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </Svg>
  )
}

export function AlertIcon({ size = 18 }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </Svg>
  )
}

export function CheckIcon({ size = 18 }) {
  return (
    <Svg size={size} strokeWidth={2.2}>
      <path d="M20 6L9 17l-5-5" />
    </Svg>
  )
}

export function InfoIcon({ size = 18 }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </Svg>
  )
}

export function CopyIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </Svg>
  )
}

export function RotateIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M23 4v6h-6" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </Svg>
  )
}

export function ChevronIcon({ open = false, size = 16 }) {
  return (
    <Svg size={size} strokeWidth={2}>
      {open ? <path d="M6 9l6 6 6-6" /> : <path d="M9 6l6 6-6 6" />}
    </Svg>
  )
}

export function BoldIcon({ size = 16 }) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M7 5h5a3.5 3.5 0 0 1 0 7H7z" />
      <path d="M7 12h6a3.5 3.5 0 0 1 0 7H7z" />
    </Svg>
  )
}

export function ItalicIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M19 4h-9" />
      <path d="M14 20H5" />
      <path d="M15 4L9 20" />
    </Svg>
  )
}

export function BulletListIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M8 6h13" />
      <path d="M8 12h13" />
      <path d="M8 18h13" />
      <circle cx="3.5" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="3.5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="3.5" cy="18" r="1" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function OrderedListIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M10 6h11" />
      <path d="M10 12h11" />
      <path d="M10 18h11" />
      <text x="3" y="8" fontSize="7" fontWeight="700" fill="currentColor" stroke="none">
        1
      </text>
      <text x="3" y="14" fontSize="7" fontWeight="700" fill="currentColor" stroke="none">
        2
      </text>
      <text x="3" y="20" fontSize="7" fontWeight="700" fill="currentColor" stroke="none">
        3
      </text>
    </Svg>
  )
}

export function LinkIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </Svg>
  )
}

export function UndoIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M9 14L4 9l5-5" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </Svg>
  )
}

export function RedoIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M15 14l5-5-5-5" />
      <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
    </Svg>
  )
}

export function ToneIcon({ id, size = 18 }) {
  switch (id) {
    case 'formal':
      return (
        <Svg size={size}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </Svg>
      )
    case 'concise':
      return (
        <Svg size={size}>
          <path d="M4 7h16" />
          <path d="M4 12h10" />
          <path d="M4 17h6" />
        </Svg>
      )
    case 'warm':
      return (
        <Svg size={size}>
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </Svg>
      )
    case 'persuasive':
      return (
        <Svg size={size}>
          <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6l-5 4H4a1 1 0 0 0-1 1z" />
          <path d="M15 9a4 4 0 0 1 0 6" />
          <path d="M18 6a8 8 0 0 1 0 12" />
        </Svg>
      )
    case 'diplomatic':
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        </Svg>
      )
    case 'assertive':
      return (
        <Svg size={size}>
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </Svg>
      )
    default:
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="6" />
        </Svg>
      )
  }
}
