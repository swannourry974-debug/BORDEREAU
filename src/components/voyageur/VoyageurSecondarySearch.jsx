import React from 'react';
import VoyageurTripSearch from './VoyageurTripSearch';

// Recherche de trajets : filtre les missions disponibles par destination.
export default function VoyageurSecondarySearch({ missions = [], destination, onDestinationChange, resultCount }) {
  return (
    <VoyageurTripSearch
      missions={missions}
      destination={destination}
      onChange={onDestinationChange}
      resultCount={resultCount}
    />
  );
}