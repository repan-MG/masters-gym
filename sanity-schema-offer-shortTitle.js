// Optional short banner titles for Masters Gym offers.
// Add these two fields to the `fields` array of the existing `offer` document
// type in the Sanity Studio project (next to bannerText / bannerText_en).
// Both are optional: offers without them keep showing bannerText in the top
// banner, exactly as before. The popup that opens on click always shows the
// full bannerText and detailText, so no conditions are lost.

export const offerShortTitleFields = [
  {
    name: 'shortTitle',
    title: 'Kort titel (banner)',
    type: 'string',
    description: 'Valfritt. Kort rad i bannern högst upp, t.ex. "Träna gratis vecka 3–4". Lämna tomt för att visa bannertexten. Hela erbjudandet visas när man klickar.',
    validation: (Rule) => Rule.max(48).warning('Håll den kort, helst under 40 tecken, så den ryms på en rad i mobilen'),
  },
  {
    name: 'shortTitle_en',
    title: 'Short title (banner, English)',
    type: 'string',
    description: 'Optional. Short line for English visitors, e.g. "Train free in weeks 3–4". Falls back to the English banner text, then the Swedish short title.',
    validation: (Rule) => Rule.max(48).warning('Keep it short, ideally under 40 characters'),
  },
]
