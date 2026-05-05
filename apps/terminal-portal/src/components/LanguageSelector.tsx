/**
 * Language Selector dropdown for the Terminal Portal header.
 * Shows active locales with native names. Updates user profile + localStorage.
 */

import { Dropdown } from '@carbon/react';
import { useTranslation } from '../lib/LocaleContext';
import { profileSDK } from '../lib/sdk';

export default function LanguageSelector() {
  const { locale, setLocale, locales } = useTranslation();

  const items = locales.map((l) => ({
    id: l.locale_code,
    text: l.native_name,
  }));

  const selectedItem = items.find((i) => i.id === locale) || items[0] || null;

  const handleChange = async ({ selectedItem: item }: { selectedItem: { id: string } | null }) => {
    if (!item || item.id === locale) return;
    setLocale(item.id);
    // Also persist to user profile (best-effort)
    try {
      await profileSDK.updateMyProfile({ language: item.id });
    } catch {
      // Non-blocking: profile update failure does not prevent locale switch
    }
  };

  if (items.length <= 1) return null;

  return (
    <div style={{ width: '160px' }}>
      <Dropdown
        id="language-selector"
        label="Language"
        hideLabel
        size="sm"
        items={items}
        selectedItem={selectedItem}
        onChange={handleChange}
        itemToString={(item: { text: string } | null) => item?.text || ''}
      />
    </div>
  );
}
