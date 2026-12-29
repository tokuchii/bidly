import {Notice,address} from '../privacy/Notice'
export const metadata={title:'Data deletion instructions · Bidly',description:'Request deletion of your Facebook Login data or Bidly account by email. No sign-in required.'}

export default function DeletionPage(){
 return <Notice deletion>
  <p>You can request deletion of your Facebook Login data, other linked sign-in data or your entire Bidly account by email. You can do this even if you cannot sign in.</p>
  <ol>
   <li><strong>Email <a href={'mailto:'+address}>{address}</a></strong> from the address you used with Bidly, if possible. Use the subject <strong>Bidly data deletion request</strong>.</li>
   <li><strong>Identify your account.</strong> Include your Bidly username or registered email and how you signed in, such as Facebook. If you lost access to that email, tell us so we can discuss another way to verify ownership.</li>
   <li><strong>Say what to delete.</strong> Specify whether you want to remove data received from Facebook, delete a particular record or close your account. Never send passwords, chat keys, one-time codes or access tokens.</li>
  </ol>
  <h2>What happens next</h2>
  <p>Bidly reviews requests manually. After verifying ownership, we will respond by email with the outcome, any records we need to retain and why. Reply in the same email thread to ask about progress.</p>
  <p>Removing a login method may affect how you sign in. Closing an account removes access to Bidly and can affect your listings, saved items and conversations. We may need to keep limited records while an auction or dispute is open, to address abuse or when required by law. Backups expire on the service provider’s schedule.</p>
  <h2>Facebook and local copies</h2>
  <p>Removing Bidly in Facebook’s Apps and Websites settings stops the connection. To delete the information Bidly already received, send the email request above. A Bidly request does not delete your Facebook account or copies saved independently by other members.</p>
  <p>To remove local keys and preferences, sign out and clear Bidly site data in each browser. This can permanently remove your access to past messages. Clearing browser data alone does not delete your account.</p>
 </Notice>
}
