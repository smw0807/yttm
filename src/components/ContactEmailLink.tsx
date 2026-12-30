import { CONTACT_EMAIL } from '@/lib/constants';

export function ContactEmailLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="wrap-anywhere text-red-600 hover:underline">
      {CONTACT_EMAIL}
    </a>
  );
}
