import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 22, ...rest }: Props) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    ...rest,
  };
}

export const EyeIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M2.5 12s3.6-6.5 9.5-6.5S21.5 12 21.5 12s-3.6 6.5-9.5 6.5S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3.2" />
  </svg>
);

export const TextIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M5 5.5h14M5 10h9M5 14.5h14M5 19h7" />
  </svg>
);

export const ChatIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M20 12.5c0 3.6-3.6 6.5-8 6.5-1 0-2-.15-2.9-.42L5 20l1.1-3.2C4.8 15.6 4 14.1 4 12.5 4 8.9 7.6 6 12 6s8 2.9 8 6.5Z" />
    <path d="M9.2 12.4h.01M12 12.4h.01M14.8 12.4h.01" />
  </svg>
);

export const CameraIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M4 8.8A2.3 2.3 0 0 1 6.3 6.5h1.2l1-1.6h6.9l1 1.6h1.3A2.3 2.3 0 0 1 20 8.8v8A2.3 2.3 0 0 1 17.7 19H6.3A2.3 2.3 0 0 1 4 16.8Z" />
    <circle cx="12" cy="12.6" r="3.1" />
  </svg>
);

export const SettingsIcon = (props: Props) => (
  <svg {...base(props)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.11a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.11A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.11A1.7 1.7 0 0 0 15.1 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.14.4.5.8 1.56 1.03H21a2 2 0 1 1 0 4h-.11A1.7 1.7 0 0 0 19.4 15Z" />
  </svg>
);

export const MicIcon = (props: Props) => (
  <svg {...base(props)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
  </svg>
);

export const SpeakerIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M4 9.5h3l4-3.5v12l-4-3.5H4Z" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </svg>
);

export const StopIcon = (props: Props) => (
  <svg {...base(props)}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" />
  </svg>
);

export const CloseIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const CheckIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M4.5 12.5 9 17l10.5-10.5" />
  </svg>
);

export const UploadIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4.5 16.5v2A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </svg>
);

export const TorchIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M8 3h8l-1.2 5.2a2 2 0 0 1-1.95 1.55h-1.7A2 2 0 0 1 9.2 8.2Z" />
    <path d="M10.5 9.8V21M13.5 9.8V21" />
  </svg>
);

export const FlipIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M4 8.5h11.5a3.5 3.5 0 0 1 0 7H9" />
    <path d="M7 5.5 4 8.5l3 3" />
    <path d="M12 12.5 9 15.5l3 3" />
  </svg>
);

export const ArrowIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const PlayIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M8 5.5v13l11-6.5Z" fill="currentColor" stroke="none" />
  </svg>
);

export const CopyIcon = (props: Props) => (
  <svg {...base(props)}>
    <rect x="9" y="9" width="11" height="11" rx="2.4" />
    <path d="M15 5.6A2.6 2.6 0 0 0 12.4 3H6.6A2.6 2.6 0 0 0 4 5.6v5.8A2.6 2.6 0 0 0 6.6 14" />
  </svg>
);

export const HomeIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z" />
  </svg>
);

export const InfoIcon = (props: Props) => (
  <svg {...base(props)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.8h.01" />
  </svg>
);

export const SparkIcon = (props: Props) => (
  <svg {...base(props)}>
    <path d="M12 3.5 13.6 9l5.4 1.6-5.4 1.6L12 17.6 10.4 12.2 5 10.6 10.4 9Z" />
  </svg>
);
