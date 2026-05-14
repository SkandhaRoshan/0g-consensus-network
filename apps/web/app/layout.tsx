import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers/Providers'
import { Toaster } from 'sonner'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: '0G Consensus Network - Multi-Agent Consensus Protocol',
  description: 'Verifiable consensus protocol for autonomous AI agents on 0G Network',
  keywords: '0G, AI, Consensus, Blockchain, TEE, Multi-Agent',
  authors: [{ name: '0G Consensus Network' }],
  openGraph: {
    title: '0G Consensus Network',
    description: 'Multi-Agent Consensus Protocol on 0G',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <Providers>
          {children}
          <Toaster position="top-right" richColors />
        </Providers>
      </body>
    </html>
  )
}
EOFcat > apps/web/app/layout.tsx << 'EOF'
import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers/Providers'
import { Toaster } from 'sonner'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: '0G Consensus Network - Multi-Agent Consensus Protocol',
  description: 'Verifiable consensus protocol for autonomous AI agents on 0G Network',
  keywords: '0G, AI, Consensus, Blockchain, TEE, Multi-Agent',
  authors: [{ name: '0G Consensus Network' }],
  openGraph: {
    title: '0G Consensus Network',
    description: 'Multi-Agent Consensus Protocol on 0G',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <Providers>
          {children}
          <Toaster position="top-right" richColors />
        </Providers>
      </body>
    </html>
  )
}
EOFcat > apps/web/app/layout.tsx << 'EOF'
import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers/Providers'
import { Toaster } from 'sonner'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: '0G Consensus Network - Multi-Agent Consensus Protocol',
  description: 'Verifiable consensus protocol for autonomous AI agents on 0G Network',
  keywords: '0G, AI, Consensus, Blockchain, TEE, Multi-Agent',
  authors: [{ name: '0G Consensus Network' }],
  openGraph: {
    title: '0G Consensus Network',
    description: 'Multi-Agent Consensus Protocol on 0G',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <Providers>
          {children}
          <Toaster position="top-right" richColors />
        </Providers>
      </body>
    </html>
  )
}
