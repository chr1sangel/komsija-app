"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import PropTypes from "prop-types";

/**
 * ThemeProvider wraps app with next-themes context,
 * using 'class' strategy and default light theme.
 */
export function ThemeProvider({ children }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false}>
      {children}
    </NextThemesProvider>
  );
}

ThemeProvider.propTypes = {
  children: PropTypes.node.isRequired,
};
