/**
 * AppColors palette — restyled to match the Figma "Doctor & Health Care
 * Booking App UI Kit" reference (dark navy primary, soft white surface,
 * yellow accent). Token names are preserved so every screen keeps working.
 */
export const AppColors = {
  // Primary — deep indigo / navy from the Figma kit
  primary: '#1E0E62',
  primaryDark: '#170F49',
  primaryLight: '#6E69A8',

  // Secondary — supporting accent (yellow / gold) for CTAs & highlights
  secondary: '#FFCB45',
  secondaryDark: '#E0A800',
  secondaryLight: '#FFE8A6',

  // Neutrals
  white: '#FFFFFF',
  background: '#FFFFFF',     // Page background — clean white
  surface: '#F4F5FA',         // Soft lavender-tinted surface for chips / icon bg
  card: '#FFFFFF',
  border: '#EFF0F6',          // Light divider
  borderDark: '#D9DBE9',

  // Text
  text: '#170F49',            // Same family as primaryDark for cohesive headings
  textSecondary: '#6E7191',   // Muted body
  textLight: '#A0A3BD',       // Tertiary / placeholder
  textOnPrimary: '#FFFFFF',

  // Semantic / status
  success: '#06C270',
  warning: '#FFB52E',
  error: '#FF4D4F',
  errorLight: '#FFE5E5',
  pending: '#FFB52E',
  confirmed: '#06C270',
  cancelled: '#FF4D4F',
  completed: '#1E0E62',

  shadow: '#170F49',
} as const;
