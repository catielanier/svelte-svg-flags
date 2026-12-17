<script lang="ts">
  import countryCodes from "./utils/countryCodes.js";

  import {
    usCodes,
    canadaCodes,
    ukCodes,
    australiaCodes,
  } from "./utils/stateCodes.js";

  import { flagAssets } from "./utils/flagAssets.js";

  interface Props {
    country: string;
    state?: string;
    width?: number;
  }

  let { country, state, width = 32 }: Props = $props();

  const subdivisionMaps: Readonly<
    Record<string, Readonly<Record<string, string | undefined>>>
  > = {
    us: usCodes,
    ca: canadaCodes,
    gb: ukCodes,
    au: australiaCodes,
  };

  const normalizedCountry = $derived(
    typeof country === "string" ? country.trim().toLowerCase() : "",
  );

  const countryObject = $derived(
    countryCodes.find(
      ({ alpha2, alpha3 }) =>
        alpha2.trim().toLowerCase() === normalizedCountry ||
        alpha3.trim().toLowerCase() === normalizedCountry,
    ),
  );

  const countryCode = $derived(countryObject?.alpha2.trim().toLowerCase());

  const stateCode = $derived.by(() => {
    if (!state || !countryCode) {
      return undefined;
    }

    const normalizedState = state.trim().toLowerCase();

    if (normalizedState.includes("-")) {
      const prefix = `${countryCode}-`;

      if (!normalizedState.startsWith(prefix)) {
        return undefined;
      }

      return normalizedState.slice(prefix.length) || undefined;
    }

    return normalizedState || undefined;
  });

  const stateName = $derived.by(() => {
    if (!countryCode || !stateCode) {
      return undefined;
    }

    const subdivisions = subdivisionMaps[countryCode];

    if (!subdivisions || !Object.hasOwn(subdivisions, stateCode)) {
      return undefined;
    }

    return subdivisions[stateCode];
  });

  const flagUrl = $derived.by(() => {
    if (!countryCode) {
      return undefined;
    }

    if (state !== undefined) {
      if (!stateCode || !stateName) {
        return undefined;
      }

      return flagAssets[`states/${countryCode}/${stateCode}.svg`];
    }

    return flagAssets[`countries/${countryCode}.svg`];
  });
</script>

{#if countryObject && flagUrl}
  <img src={flagUrl} {width} alt={stateName ?? countryObject.name} />
{/if}
