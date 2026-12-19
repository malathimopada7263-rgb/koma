import { distanceBetweenZonesKm, getZoneById } from '../data/locations';
import { LostFoundItem, MatchFactor, MatchSuggestion } from '../types/claimCheck';
import { daysBetween, tokenizeText } from './format';

export function computeMatchBetween(
  foundItem: LostFoundItem,
  lostItem: LostFoundItem
): MatchSuggestion {
  const factors: MatchFactor[] = [];

  // 1. Category match (35 pts)
  const categoryPts = foundItem.category === lostItem.category ? 35 : 0;
  factors.push({
    label: 'Category',
    points: categoryPts,
    maxPoints: 35,
    detail:
      categoryPts > 0
        ? `Both listed under ${foundItem.category}`
        : `${foundItem.category} vs. ${lostItem.category}`,
  });

  // 2. Location proximity (25 pts)
  const distanceKm = distanceBetweenZonesKm(foundItem.locationZoneId, lostItem.locationZoneId);
  let locationPts = 0;
  if (distanceKm === 0) locationPts = 25;
  else if (distanceKm <= 0.7) locationPts = 18;
  else if (distanceKm <= 1.2) locationPts = 11;
  else if (distanceKm <= 2.0) locationPts = 5;

  const foundZone = getZoneById(foundItem.locationZoneId);
  const lostZone = getZoneById(lostItem.locationZoneId);
  factors.push({
    label: 'Location proximity',
    points: locationPts,
    maxPoints: 25,
    detail:
      distanceKm === 0
        ? `Same zone (${foundZone.name})`
        : `${distanceKm.toFixed(1)} km apart (${foundZone.name} / ${lostZone.name})`,
  });

  // 3. Date proximity (20 pts)
  // Note: Found on or after lost date is expected; found slightly before gets penalized
  const dayDiff = daysBetween(foundItem.dateOccurred, lostItem.dateOccurred);
  const foundTime = new Date(`${foundItem.dateOccurred}T12:00:00`).getTime();
  const lostTime = new Date(`${lostItem.dateOccurred}T12:00:00`).getTime();
  const chronological = foundTime >= lostTime;

  let datePts = 0;
  if (chronological) {
    if (dayDiff === 0) datePts = 20;
    else if (dayDiff <= 2) datePts = 17;
    else if (dayDiff <= 5) datePts = 12;
    else if (dayDiff <= 10) datePts = 7;
  } else if (dayDiff <= 1) {
    datePts = 10;
  }

  factors.push({
    label: 'Timeline',
    points: datePts,
    maxPoints: 20,
    detail:
      dayDiff === 0
        ? 'Same day'
        : chronological
          ? `Found ${dayDiff} ${dayDiff === 1 ? 'day' : 'days'} after reported lost`
          : `Reported lost ${dayDiff} ${dayDiff === 1 ? 'day' : 'days'} after found`,
  });

  // 4. Color match (10 pts)
  const colorPts =
    foundItem.color.toLowerCase() === lostItem.color.toLowerCase() ? 10 : 0;
  factors.push({
    label: 'Color',
    points: colorPts,
    maxPoints: 10,
    detail:
      colorPts > 0
        ? `Both described as ${foundItem.color}`
        : `${foundItem.color} vs. ${lostItem.color}`,
  });

  // 5. Public text token overlap (10 pts) — strictly uses PUBLIC fields only!
  const foundTokens = new Set(tokenizeText(`${foundItem.title} ${foundItem.publicDescription}`));
  const lostTokens = new Set(tokenizeText(`${lostItem.title} ${lostItem.publicDescription}`));
  const shared: string[] = [];
  for (const token of foundTokens) {
    if (lostTokens.has(token)) shared.push(token);
  }
  const keywordPts = Math.min(10, shared.length * 4);
  factors.push({
    label: 'Public wording overlap',
    points: keywordPts,
    maxPoints: 10,
    detail:
      shared.length > 0
        ? `Shared terms: ${shared.slice(0, 4).join(', ')}`
        : 'No shared descriptive terms',
  });

  const score = factors.reduce((sum, f) => sum + f.points, 0);

  return {
    id: `match-${foundItem.id}-${lostItem.id}`,
    foundItem,
    lostItem,
    score,
    distanceKm,
    dayDiff,
    factors,
  };
}

export function generateMatchSuggestions(
  items: LostFoundItem[],
  minScore = 40
): MatchSuggestion[] {
  const activeFound = items.filter(
    (item) => item.type === 'found' && item.status !== 'closed'
  );
  const activeLost = items.filter(
    (item) => item.type === 'lost' && item.status !== 'closed'
  );

  const suggestions: MatchSuggestion[] = [];
  for (const foundItem of activeFound) {
    for (const lostItem of activeLost) {
      if (foundItem.reporterId === lostItem.reporterId) continue;
      const suggestion = computeMatchBetween(foundItem, lostItem);
      if (suggestion.score >= minScore) {
        suggestions.push(suggestion);
      }
    }
  }

  return suggestions.sort((a, b) => b.score - a.score);
}

export function getMatchesForItem(
  target: LostFoundItem,
  items: LostFoundItem[],
  minScore = 35
): MatchSuggestion[] {
  const oppositeType = target.type === 'found' ? 'lost' : 'found';
  return items
    .filter(
      (item) =>
        item.type === oppositeType &&
        item.status !== 'closed' &&
        item.id !== target.id &&
        item.reporterId !== target.reporterId
    )
    .map((other) =>
      target.type === 'found'
        ? computeMatchBetween(target, other)
        : computeMatchBetween(other, target)
    )
    .filter((m) => m.score >= minScore)
    .sort((a, b) => b.score - a.score);
}
