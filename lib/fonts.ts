import { Inter, JetBrains_Mono, Montserrat } from 'next/font/google';

// next/font downloads the fonts at build time and serves them from this site (no request to Google at runtime).
const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-inter' });
const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['500', '600', '700'], variable: '--font-montserrat' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin', 'latin-ext'], weight: ['400', '500'], variable: '--font-jetbrains-mono' });

/** Class names for <html>: brand fonts as CSS variables (Inter for text, Montserrat for headings, JetBrains Mono for code). */
export const fontClasses = `${inter.className} ${inter.variable} ${montserrat.variable} ${jetbrainsMono.variable}`;
