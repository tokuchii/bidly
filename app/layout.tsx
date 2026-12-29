import {PhotoViewerProvider} from './Photos'
import {LanguageProvider} from "./language"
import type { Metadata } from 'next'
import './globals.css'
import './glass.css'
import 'photoswipe/style.css'
import './world.css'
import './photos.css'
import './pass.css'
import './inbox.css'
import './account.css'
import 'leaflet/dist/leaflet.css'
import './location.css'
import './nearby.css'
import './auction-map.css'
export const metadata: Metadata = {
 title:'Bidly — Live Auctions',
 description:'Browse items, place bids or start your own auction.',
 icons:{icon:'/favicon.svg'}
}
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="en"><body><LanguageProvider><PhotoViewerProvider>{children}</PhotoViewerProvider></LanguageProvider></body></html>
}

