<script lang="ts">
  import countryCodes from "./utils/countryCodes.js";
  import {
    usCodes,
    canadaCodes,
    ukCodes,
    australiaCodes,
  } from "./utils/stateCodes.js";

  interface Props {
    country: string;
    state?: string;
    width?: number;
  }

  let { country, state, width = 32 }: Props = $props();

  const countryFlags = import.meta.glob<string>("./countries/*.svg", {
    eager: true,
    query: "?url",
    import: "default",
  });

  const stateFlags = import.meta.glob<string>("./states/**/*.svg", {
    eager: true,
    query: "?url",
    import: "default",
  });

  const subdivisionMaps: Readonly<
    Record<string, Readonly<Record<string, string | undefined>>>
  > = {
    us: usCodes,
    ca: canadaCodes,
    gb: ukCodes,
    au: australiaCodes,
  };

  const normalizedCountry = $derived(country.trim().toLowerCase());

  const countryObject = $derived(
    countryCodes.find(
      ({ alpha2, alpha3 }) =>
        alpha2.toLowerCase() === normalizedCountry ||
        alpha3.toLowerCase() === normalizedCountry,
    ),
  );

  const countryCode = $derived(countryObject?.alpha2.toLowerCase());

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

      return stateFlags[`./states/${countryCode}/${stateCode}.svg`];
    }

    return countryFlags[`./countries/${countryCode}.svg`];
  });
</script>

{#if countryObject && flagUrl}
  <img src={flagUrl} {width} alt={stateName ?? countryObject.name} />
{/if}

