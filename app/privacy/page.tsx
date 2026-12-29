import {Notice,address} from './Notice'
export const metadata={title:'Privacy policy · Bidly',description:'How Bidly uses account, Facebook Login, auction and chat information, and how to contact us about your data.'}

export default function PrivacyPage(){
 return <Notice>
  <p>Bidly is an auction marketplace where members list items, place bids and message one another. This policy covers the Bidly website, including Facebook Login. You can contact the operator of Bidly in the Philippines at <a href={'mailto:'+address}>{address}</a>.</p>
  <h2>Signing in and linking accounts</h2>
  <p>We use your username, verified email, account ID and sign-in method to create your profile, authenticate you, link accounts and help you regain access. Supabase Auth handles passwords and sessions.</p>
  <p>If you choose Facebook, Google or GitHub, the provider may share your account identifier, email and basic profile details such as your name and photo. Supabase processes these details and login tokens to complete sign-in or linking. We use Facebook data for account access. We do not post on your behalf or sell your information.</p>
  <h2>Auctions and shared links</h2>
  <p>We store listing details, photos, the location you select, bids, saved items and handover status to run auctions. Members can see listings and bid activity with numeric member IDs. Anyone with a shared auction link can view the cover image, item summary, price and timing. Avoid personal details in listing text and photos.</p>
  <p>Buyers and sellers arrange delivery and payment directly. Bidly does not process those payments. Information you send to another person may be saved by them.</p>
  <h2>Map and address lookup</h2>
  <p>Opening the map requests map tiles from OpenStreetMap, which can see your IP address and the area you view. Your browser asks for location access only when you choose “Use my location”. You can place the pin yourself or enter the city and country without GPS.</p>
  <p>When you select a pin or use GPS to fill in a listing or filter address, Bidly sends the rounded coordinates to Photon, operated by komoot, to suggest an address. You can correct the suggestion. The listing shows your city and country. We do not save the exact pin, street, district or postal code to the listing. Searching for a city uses local GeoNames place data.</p>
  <p>Nearby estimates straight-line distances on your device. The point you search from stays in the tab and is not sent to our address lookup or saved in your account. As described above, map tiles reveal the area you view. When listing an item with a pin, you can share an approximate area with other members. Bidly stores the coordinates rounded to two decimal places for this purpose. Turn this option off to use only your city. When we can identify the city, we can estimate distance from its center. Members can see the approximate area or city center on the Nearby map alongside the auction preview.</p>
  <h2>Conversations and devices</h2>
  <p>Your browser encrypts messages and tracking details for the participants. Bidly stores encrypted contents, public device keys, participant and auction IDs, timestamps, blocks and read status. Temporary encrypted typing signals help the other participant see when you are writing.</p>
  <p>Cookies maintain your sign-in. Browser storage holds preferences, chat keys and activity settings. Clearing site data may permanently remove access to older messages on that device.</p>
  <h2>Services we use</h2>
  <p>Supabase provides authentication, database storage and live typing. Vercel hosts the website and handles web requests. These services may process account data and technical information such as IP addresses, browser details and request logs to deliver and protect Bidly. Processing may take place outside the Philippines. If you email us, Gmail handles your request and replies.</p>
  <h2>Retention and your choices</h2>
  <p>We keep account records while you use Bidly. Auction and message history can remain after an auction closes. You can <a href="/data-deletion">request deletion</a> at any time. Records needed to resolve an open auction, investigate misuse, handle disputes or meet legal obligations may be kept until that need ends. Backup copies may remain until the provider’s backup cycle expires.</p>
  <p>Contact us to request access, correction, a copy, restriction or deletion of your data, or to object to processing or withdraw consent where applicable. We may verify account ownership before acting. You may also raise concerns with the <a href="https://privacy.gov.ph/" rel="noreferrer">National Privacy Commission</a>. We will update the date above when this notice changes.</p>
 </Notice>
}
