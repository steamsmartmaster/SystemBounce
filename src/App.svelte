<script lang="ts">
    import Router, {location} from "svelte-spa-router";
    import Hud from "./routes/hud/Hud.svelte";
    import {confirmVirtualScreen, getVirtualScreen} from "./integration/rest";
    import {cleanupListeners, listenAlways} from "./integration/ws";
    import {onMount} from "svelte";
    import {insertPersistentData} from "./integration/persistent_storage";
    import {isStatic} from "./integration/host";
    import Inventory from "./routes/inventory/Inventory.svelte";
    import Title from "./routes/menu/title/Title.svelte";
    import Multiplayer from "./routes/menu/multiplayer/Multiplayer.svelte";
    import AltManager from "./routes/menu/altmanager/AltManager.svelte";
    import Singleplayer from "./routes/menu/singleplayer/Singleplayer.svelte";
    import ProxyManager from "./routes/menu/proxymanager/ProxyManager.svelte";
    import None from "./routes/none/None.svelte";
    import Disconnected from "./routes/menu/disconnected/Disconnected.svelte";
    import Connecting from "./routes/menu/connecting/Connecting.svelte";
    import BasicMenu from "./routes/menu/basicmenu/BasicMenu.svelte";
    import Browser from "./routes/browser/Browser.svelte";
    import TabbedClickGui from "./routes/clickgui/TabbedClickGui.svelte";
    import Menu from "./routes/menu/common/Menu.svelte";
    import MenuContent from "./routes/menu/common/MenuContent.svelte";
    import {push} from "./integration/router";
    import {initTheme} from "./theme/theme_store";

    const menuRoutes = {
        "/title": Title,
        "/multiplayer": Multiplayer,
        "/altmanager": AltManager,
        "/singleplayer": Singleplayer,
        "/proxymanager": ProxyManager,
    };

    const routes = {
        "/clickgui": TabbedClickGui,
        "/hud": Hud,
        "/inventory": Inventory,
        "/none": None,
        "/connecting": Connecting,
        "/disconnected": Disconnected,
        "/basicmenu": BasicMenu,
        "/browser": Browser
    };

    function isMenuRoute(route: string): boolean {
        return route in menuRoutes;
    }

    async function changeRoute(name: string) {
        const nextRoute = `/${name}`;
        if (!isMenuRoute($location) || !isMenuRoute(nextRoute)) {
            cleanupListeners();
        }

        console.log(`[Router] Redirecting to ${name}`);
        await push(nextRoute);
        await confirmVirtualScreen(name);
    }

    onMount(async () => {
        // Applies the default tokens synchronously, then reads the persisted
        // theme settings and starts listening for light/dark changes.
        initTheme();

        try {
            await insertPersistentData();
        } catch (error) {
            console.error("[Storage] Failed to load persistent data", error);
        }

        if (isStatic) {
            return;
        }

        let screenRevision = 0;

        async function syncVirtualScreen() {
            const revision = ++screenRevision;
            const virtualScreen = await getVirtualScreen();
            // A screen event can arrive while the snapshot is in flight.
            if (revision === screenRevision) {
                await changeRoute(virtualScreen.name || "none");
            }
        }

        listenAlways("socketReady", syncVirtualScreen);

        listenAlways("virtualScreen", async (event: any) => {
            ++screenRevision;
            console.log(`[Router] Virtual screen change to ${event.screenName}`);
            const action = event.action;

            switch (action) {
                case "close":
                    await changeRoute("none");
                    break;
                case "open":
                    await changeRoute(event.screenName || "none");
                    break;
            }
        });

        await syncVirtualScreen();
    });
</script>

<main>
    {#if isMenuRoute($location)}
        <Menu>
            {#key $location}
                <MenuContent>
                    <Router routes={menuRoutes}/>
                </MenuContent>
            {/key}
        </Menu>
    {:else}
        <Router {routes}/>
    {/if}
</main>

<style lang="scss">
  main {
    height: 100%;
    width: 100%;
  }
</style>
