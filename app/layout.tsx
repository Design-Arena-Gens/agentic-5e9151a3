import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'SmartTeammates - AI Bot Simulation',
  description: 'Intelligent teammate bot simulation by Skyline',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
