import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { IntroOverlay } from "./IntroOverlay";

describe("IntroOverlay", () => {
  it("renders the hybrid cinematic with native playback controls", () => {
    render(<IntroOverlay returnFocusTo={null} onClose={() => undefined} onBegin={() => undefined} autoplay voiceEnabled effectsEnabled voiceVolume={0.7} effectsVolume={0.5} ambienceVolume={0.3} />);

    expect(screen.getByRole("dialog", { name: "The Falling Dragon" })).toBeVisible();
    expect(screen.getByLabelText("The Falling Dragon cinematic")).toHaveAttribute(
      "src",
      "/assets/video/shardbound-intro-pilot-hybrid.mp4",
    );
    expect(screen.getByLabelText("The Falling Dragon cinematic")).toHaveAttribute("controls");
    expect(document.querySelector("track[kind='captions']")).toHaveAttribute(
      "src",
      "/assets/video/shardbound-intro-pilot.en.vtt",
    );
  });

  it("closes on Escape, restores focus, and can begin the journey", async () => {
    const onClose = vi.fn();
    const onBegin = vi.fn();
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const user = userEvent.setup();
    const view = render(<IntroOverlay returnFocusTo={opener} onClose={onClose} onBegin={onBegin} autoplay={false} voiceEnabled={false} effectsEnabled={false} voiceVolume={0} effectsVolume={0} ambienceVolume={0} />);

    expect(screen.getByRole("button", { name: "Close opening signal" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Begin the journey" }));
    expect(onBegin).toHaveBeenCalledOnce();
    view.unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it("falls back to local motion and then to the poster when both videos fail", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    render(<IntroOverlay returnFocusTo={null} onClose={() => undefined} onBegin={() => undefined} autoplay={false} voiceEnabled effectsEnabled voiceVolume={1} effectsVolume={1} ambienceVolume={1} />);

    fireEvent.play(screen.getByLabelText("The Falling Dragon cinematic"));
    fireEvent.error(screen.getByLabelText("The Falling Dragon cinematic"));
    expect(screen.getByLabelText("The Falling Dragon cinematic")).toHaveAttribute(
      "src",
      "/assets/video/shardbound-intro-pilot-local.mp4",
    );
    fireEvent.error(screen.getByLabelText("The Falling Dragon cinematic"));
    expect(screen.getByRole("status")).toHaveTextContent("motion record is unavailable");
    expect(screen.getByRole("img", { name: /falling dragon over Emberwake/ })).toBeVisible();
    expect(play).toHaveBeenCalled();
    expect(pause).toHaveBeenCalled();
    play.mockRestore();
    pause.mockRestore();
  });
});
