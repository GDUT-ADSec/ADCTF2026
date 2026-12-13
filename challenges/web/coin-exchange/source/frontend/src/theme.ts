import { createTheme } from '@mui/material/styles';

export const EXCHANGE_COLORS = {
  bgPage: '#0B0E11',
  bgSurface: '#14181F',
  bgElevated: '#1B2029',
  bgHover: '#232A36',
  border: '#252C38',
  textPrimary: '#EAECEF',
  textSecondary: '#848E9C',
  up: '#0ECB81',
  upHover: '#16DC8F',
  upSoft: 'rgba(14, 203, 129, 0.14)',
  down: '#F6465D',
  downHover: '#FF5B70',
  downSoft: 'rgba(246, 70, 93, 0.14)',
  accent: '#F0B90B',
  accentSoft: 'rgba(240, 185, 11, 0.14)',
} as const;

export const exchangeTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: EXCHANGE_COLORS.accent,
      contrastText: '#0B0E11',
    },
    success: {
      main: EXCHANGE_COLORS.up,
      contrastText: '#061A12',
    },
    error: {
      main: EXCHANGE_COLORS.down,
      contrastText: '#FFFFFF',
    },
    background: {
      default: EXCHANGE_COLORS.bgPage,
      paper: EXCHANGE_COLORS.bgSurface,
    },
    text: {
      primary: EXCHANGE_COLORS.textPrimary,
      secondary: EXCHANGE_COLORS.textSecondary,
    },
    divider: EXCHANGE_COLORS.border,
  },
  typography: {
    fontFamily: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: EXCHANGE_COLORS.bgPage,
          color: EXCHANGE_COLORS.textPrimary,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: EXCHANGE_COLORS.bgSurface,
          border: `1px solid ${EXCHANGE_COLORS.border}`,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: EXCHANGE_COLORS.bgElevated,
          '& fieldset': {
            borderColor: EXCHANGE_COLORS.border,
          },
          '&:hover fieldset': {
            borderColor: '#3A4454',
          },
          '&.Mui-focused fieldset': {
            borderColor: EXCHANGE_COLORS.accent,
            borderWidth: 1,
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
        },
      },
    },
  },
});
