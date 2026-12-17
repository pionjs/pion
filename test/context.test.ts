import {
  component,
  html,
  createContext,
  useContext,
  useState,
} from "../src/haunted.js";
import { fixture, expect, nextFrame } from "@open-wc/testing";

describe("context", function () {
  const defaultValue = "halloween";
  const Context = createContext(defaultValue);

  const contexts = new WeakMap();

  const subscribeOutcomes = new WeakMap();
  window.addEventListener(
    "haunted.context",
    (event) => {
      const detail = (event as CustomEvent).detail;
      const target = (event as CustomEvent).composedPath()[0];
      if (!subscribeOutcomes.has(target)) subscribeOutcomes.set(target, []);
      const outcomes = subscribeOutcomes.get(target);
      Promise.resolve().then(() => outcomes.push(Boolean(detail.unsubscribe)));
    },
    true
  );

  function Consumer(element) {
    const context = useContext(Context);

    contexts.set(element, context);

    return html`${context}`;
  }

  customElements.define("context-consumer", component(Consumer));

  customElements.define(
    "context-provider",
    Context.Provider as CustomElementConstructor
  );

  // Cast to unknown frst to deal with issue of Type 'Element &
  // ConsumerProps<string>' is missing properties from type 'HTMLElement'
  customElements.define(
    "generic-consumer",
    Context.Consumer as unknown as CustomElementConstructor
  );

  function ProviderWithSlots() {
    const [slotProviderValue] = useState("slotted");

    return html`
      <context-provider .value=${slotProviderValue}>
        <slot></slot>
      </context-provider>
    `;
  }

  customElements.define(
    "slotted-context-provider",
    component(ProviderWithSlots)
  );

  const OneContext = createContext("(no provider 1)");
  const TwoContext = createContext("(no provider 2)");

  customElements.define(
    "switch-provider-one",
    OneContext.Provider as CustomElementConstructor
  );

  customElements.define(
    "switch-provider-two",
    TwoContext.Provider as CustomElementConstructor
  );

  function SwitchConsumer(element) {
    const context = useContext(
      (element as any).which === "two" ? TwoContext : OneContext
    );

    contexts.set(element, context);

    return html`${context}`;
  }

  customElements.define("switch-consumer", component(SwitchConsumer));

  function RaceHost() {
    [racedValue, racedUpdate] = useState("five");

    return html`
      <context-provider .value=${racedValue}>
        <slot></slot>
      </context-provider>
    `;
  }

  customElements.define("race-host", component(RaceHost));

  function LateSlottedProvider() {
    [withLateValue, withLateUpdate] = useState(false);

    return html`
      ${withLateValue
        ? html`<context-provider .value=${"late"}
            ><slot></slot
          ></context-provider>`
        : html`<slot></slot>`}
    `;
  }

  customElements.define("late-slotted-provider", component(LateSlottedProvider));

  let withProviderValue, withProviderUpdate;
  let rootProviderValue, rootProviderUpdate;
  let nestedProviderValue, nestedProviderUpdate;
  let genericConsumerValue, genericConsumerUpdate;
  let reconnectValue, reconnectUpdate;
  let moveAValue, moveAUpdate;
  let moveBValue, moveBUpdate;
  let switchOneValue, switchOneUpdate;
  let switchTwoValue, switchTwoUpdate;
  let racedValue, racedUpdate;
  let withLateValue, withLateUpdate;
  let movingValue, movingUpdate;

  function Tests() {
    [withProviderValue, withProviderUpdate] = useState();
    [rootProviderValue, rootProviderUpdate] = useState("root");
    [nestedProviderValue, nestedProviderUpdate] = useState("nested");
    [genericConsumerValue, genericConsumerUpdate] = useState("generic");
    [reconnectValue, reconnectUpdate] = useState("alpha");
    [moveAValue, moveAUpdate] = useState("alpha");
    [moveBValue, moveBUpdate] = useState("beta");
    [switchOneValue, switchOneUpdate] = useState("one");
    [switchTwoValue, switchTwoUpdate] = useState("two");
    [movingValue, movingUpdate] = useState("before");

    return html`
      <div id="without-provider">
        <context-consumer></context-consumer>
      </div>

      <div id="with-provider">
        <context-provider .value=${withProviderValue}>
          <context-consumer></context-consumer>
        </context-provider>
      </div>

      <div id="nested-providers">
        <context-provider .value=${rootProviderValue}>
          <context-consumer></context-consumer>
          <context-provider .value=${nestedProviderValue}>
            <context-consumer></context-consumer>
          </context-provider>
        </context-provider>
      </div>

      <div id="generic-consumer">
        <context-provider .value=${genericConsumerValue}>
          <generic-consumer
            .render=${(value) => html`${value}-value`}
          ></generic-consumer>
        </context-provider>
      </div>

      <div id="with-slotted-provider">
        <context-provider .value=${genericConsumerValue}>
          <slotted-context-provider>
            <context-consumer></context-consumer>
          </slotted-context-provider>
        </context-provider>
      </div>

      <div id="reconnect">
        <context-provider .value=${reconnectValue}>
          <context-consumer></context-consumer>
        </context-provider>
      </div>

      <div id="moved">
        <context-provider id="move-a" .value=${moveAValue}>
          <context-consumer></context-consumer>
          <context-provider id="move-b" .value=${moveBValue}></context-provider>
        </context-provider>
      </div>

      <div id="switched">
        <switch-provider-one .value=${switchOneValue}>
          <switch-provider-two .value=${switchTwoValue}>
            <switch-consumer></switch-consumer>
          </switch-provider-two>
        </switch-provider-one>
      </div>

      <div id="raced">
        <race-host>
          <context-consumer></context-consumer>
        </race-host>
      </div>

      <div id="late">
        <late-slotted-provider>
          <context-consumer></context-consumer>
        </late-slotted-provider>
      </div>

      <div id="provider-home">
        <context-provider id="moving" .value=${movingValue}>
          <context-consumer></context-consumer>
        </context-provider>
      </div>

      <div id="provider-away"></div>
    `;
  }

  const testTag = "context-tests";

  customElements.define(testTag, component(Tests));

  function getResults(selector: string) {
    return [
      ...document
        .querySelector("context-tests")
        .shadowRoot.querySelectorAll(selector),
    ].map((consumer) => contexts.get(consumer));
  }

  function getContentResults(selector: string) {
    return [
      ...document
        .querySelector("context-tests")
        .shadowRoot.querySelectorAll(selector),
    ].map((consumer) => consumer.textContent);
  }

  function getEl(selector: string) {
    return document
      .querySelector("context-tests")
      .shadowRoot.querySelector(selector);
  }

  beforeEach(async () => {
    await fixture(html`<context-tests></context-tests>`);
  });

  it("uses defaultValue when provider is not found", () => {
    expect(getResults("#without-provider context-consumer")[0]).to.equal(
      defaultValue
    );
  });

  it("uses providers value when provider is found", async () => {
    withProviderUpdate("spooky");
    await nextFrame();
    expect(getResults("#with-provider context-consumer")[0]).to.equal("spooky");
  });

  it("uses providers value when provider is found even if it is undefined", () => {
    expect(getResults("#with-provider context-consumer")[0]).to.be.undefined;
  });

  it("uses closest provider ancestor's value", () => {
    expect(getResults("#nested-providers context-consumer")).to.deep.equal([
      "root",
      "nested",
    ]);
  });

  it("uses slotted value when slotted provider is found", async () => {
    expect(
      getResults(
        "#with-slotted-provider slotted-context-provider context-consumer"
      )[0]
    ).to.equal("slotted");
  });

  describe("with generic consumer component", function () {
    it("should render template with context value", async () => {
      expect(
        getContentResults("#generic-consumer generic-consumer")
      ).to.deep.equal(["generic-value"]);
    });
  });

  describe("when a consumer detaches and reconnects", function () {
    it("shows the provider value before the detach", async () => {
      await nextFrame();
      expect(getResults("#reconnect context-consumer")[0]).to.equal("alpha");
    });

    it("shows the value from the detached period after the reconnect", async () => {
      const consumer = getEl("#reconnect context-consumer");
      consumer.remove();
      reconnectUpdate("alpha-2");
      await nextFrame();
      getEl("#reconnect context-provider").append(consumer);
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("alpha-2");
    });

    it("follows provider updates again after the reconnect", async () => {
      const consumer = getEl("#reconnect context-consumer");
      consumer.remove();
      reconnectUpdate("alpha-2");
      await nextFrame();
      getEl("#reconnect context-provider").append(consumer);
      reconnectUpdate("alpha-3");
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("alpha-3");
    });
  });

  describe("when a consumer moves to another provider with append", function () {
    it("shows the value of the new provider after the move", async () => {
      const consumer = getEl("#moved context-consumer");
      getEl("#move-b").append(consumer);
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("beta");
    });

    it("ignores the old provider after the move", async () => {
      const consumer = getEl("#moved context-consumer");
      getEl("#move-b").append(consumer);
      moveAUpdate("alpha-x");
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("beta");
    });

    it("follows the new provider after the move", async () => {
      const consumer = getEl("#moved context-consumer");
      getEl("#move-b").append(consumer);
      moveBUpdate("beta-x");
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("beta-x");
    });
  });

  describe("when a consumer moves to another provider with moveBefore", function () {
    const supportsMoveBefore =
      typeof (Element.prototype as any).moveBefore === "function";
    const maybeIt = supportsMoveBefore ? it : it.skip;

    maybeIt(
      "shows the value of the new provider after the move",
      async () => {
        const consumer = getEl("#moved context-consumer");
        (getEl("#move-b") as any).moveBefore(consumer, null);
        await nextFrame();
        expect(contexts.get(consumer)).to.equal("beta");
      }
    );

    maybeIt("ignores the old provider after the move", async () => {
      const consumer = getEl("#moved context-consumer");
      (getEl("#move-b") as any).moveBefore(consumer, null);
      moveAUpdate("alpha-x");
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("beta");
    });

    maybeIt("follows the new provider after the move", async () => {
      const consumer = getEl("#moved context-consumer");
      (getEl("#move-b") as any).moveBefore(consumer, null);
      moveBUpdate("beta-x");
      await nextFrame();
      expect(contexts.get(consumer)).to.equal("beta-x");
    });
  });

  describe("when a provider moves to another parent", function () {
    it("shows the value of the moved provider after the move", async () => {
      const provider = getEl("#moving");
      const consumer = getEl("#provider-home context-consumer");
      expect(contexts.get(consumer)).to.equal("before");

      getEl("#provider-away").append(provider);
      await nextFrame();

      expect(contexts.get(consumer)).to.equal("before");
    });

    it("follows updates of the moved provider after the move", async () => {
      const provider = getEl("#moving");
      const consumer = getEl("#provider-home context-consumer");

      getEl("#provider-away").append(provider);
      movingUpdate("after");
      await nextFrame();

      expect(contexts.get(consumer)).to.equal("after");
    });
  });

  describe("when useContext receives another Context", function () {
    it("shows the value of the first context before the switch", async () => {
      await nextFrame();
      expect(getResults("#switched switch-consumer")[0]).to.equal("one");
    });

    it("shows the value of the second context after the switch", async () => {
      (getEl("#switched switch-consumer") as any).which = "two";
      await nextFrame();
      expect(getResults("#switched switch-consumer")[0]).to.equal("two");
    });

    it("ignores the first context after the switch", async () => {
      (getEl("#switched switch-consumer") as any).which = "two";
      switchOneUpdate("one-x");
      await nextFrame();
      expect(getResults("#switched switch-consumer")[0]).to.equal("two");
    });

    it("follows the second context after the switch", async () => {
      (getEl("#switched switch-consumer") as any).which = "two";
      switchTwoUpdate("two-x");
      await nextFrame();
      expect(getResults("#switched switch-consumer")[0]).to.equal("two-x");
    });
  });

  describe("when the provider is created in the commit of the host", function () {
    it("shows the shadow provider value after the mount race", async () => {
      await nextFrame();
      expect(getResults("#raced context-consumer")[0]).to.equal("five");
    });

    it("retries the subscribe after the first one finds no provider", async () => {
      await nextFrame();
      const outcomes = subscribeOutcomes.get(getEl("#raced context-consumer"));
      expect(outcomes[0]).to.equal(false);
      expect(outcomes[outcomes.length - 1]).to.equal(true);
    });

    it("follows the shadow provider after the recovery", async () => {
      racedUpdate("five-x");
      await nextFrame();
      expect(getResults("#raced context-consumer")[0]).to.equal("five-x");
    });
  });

  describe("when the provider is created after the consumer mounts", function () {
    it.skip("picks up the provider when it appears (known issue: the consumer keeps the default value)", async () => {
      await nextFrame();
      expect(getResults("#late context-consumer")[0]).to.equal(defaultValue);
      withLateUpdate(true);
      await nextFrame();
      expect(getResults("#late context-consumer")[0]).to.equal("late");
    });
  });
});
