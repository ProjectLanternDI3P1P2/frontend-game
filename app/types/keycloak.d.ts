import type Keycloak from "keycloak-js";
import type { ShallowRef } from "vue";

declare module "#app" {
  interface NuxtApp {
    $keycloak: ShallowRef<Keycloak>;
  }
}

declare module "vue" {
  interface ComponentCustomProperties {
    $keycloak: ShallowRef<Keycloak>;
  }
}

export {};
