using System.Numerics;
using static LockNine.BoxingInput;

namespace LockNine;

public sealed partial class BoxingGame
{
    private BoxingInput planned, cover;
    private int wait, defend;
    private float circle;
    private bool rest;

    private void OpeningPlan()
    {
        planned = Jab;
        wait = 51;
        defend = 0;
        cover = 0;
        circle = 0;
        rest = false;
    }

    private void PickPlan(float distance)
    {
        rest = Mesa.Stamina < 26;
        bool inside = distance < 1.06f;
        int roll = random.Next(100);
        planned = inside ? roll switch { < 25 => Uppercut, < 62 => Hook, < 85 => Cross, _ => Jab }
            : roll switch { < 44 => Jab, < 75 => Cross, < 92 => Hook, _ => Uppercut };
        int low = Harbor.Guard > .5f ? (Harbor.Body ? 15 : 58) : 31;
        if (random.Next(100) < low) planned |= BoxingInput.Body;
        if (Mesa.Stamina > 58 && random.Next(5) == 0) planned |= BoxingInput.Power;
        circle = (random.Next(2) == 0 ? -1 : 1) * (.16f + .31f * random.NextSingle());
        cover = random.Next(100) switch { < 35 => Guard, < 48 => Guard | BoxingInput.Body, _ => 0 };
        wait = random.Next(4) == 0 ? random.Next(3, 11) : random.Next(20, 51);
    }

    private (Vector2 move, BoxingInput input) Opponent(Vector2 toward, float distance)
    {
        if (Mesa.Acting) return default;
        if (planned == 0) PickPlan(distance);
        if (Mesa.Stamina >= 53) rest = false;
        if (!rest && Mesa.CounterTicks is > 0 and <= 18 && distance < 1.22f)
        {
            planned = distance < .98f ? Hook : Cross;
            wait = 0;
        }
        var across = Across(toward);
        if (Vector2.Dot(Mesa.Position, across) * Math.Sign(circle) > 1.85f) circle = -circle;
        float reach = Technique(SelectPunch(planned)).Reach;
        float target = rest ? 1.83f : wait > 28 ? 1.51f : reach - .18f;
        var move = toward * Math.Clamp((distance - target) * 3.1f, -.62f, .78f) + across * circle;

        // Read an already visible wind-up, never the incoming player's button edges.
        if (Mesa.Thrown > 0 && Harbor.PoseTick == 11 && Harbor.Contact > 11 &&
            distance < 1.5f && random.Next(100) < 34)
        {
            if (!Harbor.Body && Mesa.Stamina > 20 && random.Next(2) == 0) return (move, Slip);
            defend = 15;
            cover = Guard | (Harbor.Body ? BoxingInput.Body : 0);
        }
        if (defend > 0)
        {
            defend--;
            return (move, cover);
        }
        if (rest) return (move, 0);
        if (wait > 0) wait--;
        if (wait == 0 && distance <= reach + .04f)
        {
            var punch = planned;
            planned = 0;
            return (move, punch);
        }
        return (move, wait > 5 ? cover : 0);
    }
}
