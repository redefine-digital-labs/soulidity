// Filter marketplace events and structured commands, including older cached records.
export function readable(text) {
  return !/^(?:@\S+$|\S+:\S+:|\w+=\S+)|auction proceeds|conversion fee|royalties|buyback|\bxrp\.cafe\b|\bNFT\b.*\bGram\b|\b(?:listing|listed|delisted|commission|cashback|payout)\b|\b(?:buy|sell)\s+\d|\b(?:order|payment)\s*#|\[\d+\]\s*\w+:/i.test(
    text,
  );
}
