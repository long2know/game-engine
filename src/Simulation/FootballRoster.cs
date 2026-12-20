namespace LockNine;

public sealed record FootballRosterEntry(int Slot, int Number, string Name, int Pace);

public sealed partial class FootballGame
{
    // Each row is a position in formation order, starter first. Pro carries
    // two full units plus nine third strings; College dresses the whole chart.
    private static readonly int[][] Harbor =
    [
        [12, 4, 9, 3, 6], [24, 36, 22, 25, 42], [83, 13, 80, 1, 89], [11, 86, 14, 5, 10],
        [16, 18, 84, 2, 17], [88, 87, 85, 49, 48], [71, 75, 70, 72, 78], [64, 60, 61, 65, 69],
        [55, 57, 58, 59], [68, 63, 62, 67, 50], [77, 76, 73, 74],
        [21, 34, 15, 28, 7], [31, 40, 8, 30, 11], [23, 37, 6, 10], [52, 46, 56, 53, 48],
        [54, 51, 45, 50, 43], [27, 39, 20, 29, 41], [33, 26, 19, 17, 32], [91, 97, 90, 65, 70],
        [95, 94, 58, 66], [99, 92, 75, 55], [93, 98, 96, 59, 72]
    ];
    private static readonly int[][] Mesa =
    [
        [7, 15, 2, 10, 6], [28, 34, 38, 23, 49], [18, 80, 89, 3, 14], [81, 17, 82, 5, 9],
        [13, 84, 11, 1, 16], [85, 87, 86, 44, 88], [74, 73, 71, 77, 78], [69, 63, 61, 62, 60],
        [53, 54, 56, 57], [66, 67, 65, 68, 64], [72, 75, 70, 76],
        [22, 27, 25, 13, 12], [29, 36, 9, 3, 44], [26, 30, 31, 10], [50, 42, 46, 51, 47],
        [58, 55, 41, 52, 59], [20, 24, 33, 37, 4], [32, 39, 17, 43, 38], [90, 92, 95, 62, 65],
        [94, 91, 53, 67], [98, 97, 73, 72], [96, 99, 93, 74, 78]
    ];
    private static readonly int[] ThreeDeep = [0, 1, 2, 5, 6, 11, 15, 16, 18];
    private static readonly int[] BasePace = [84, 87, 91, 88, 86, 80, 66, 63, 64, 62, 67, 87, 85, 88, 79, 78, 89, 88, 71, 66, 65, 70];
    private static readonly string[] First =
    [
        "Arlo", "Kian", "Rory", "Jalen", "Cass", "Idris", "Remy", "Tavi", "Otis", "Zane", "Levi", "Micah",
        "Nico", "Kai", "Damon", "Theo", "Marcel", "Trey", "Emil", "Darius", "Milo", "Ezra", "Cole", "Hugo",
        "Luka", "Shai", "Ellis", "Amir", "Oscar"
    ];
    private static readonly string[] Last =
    [
        "Merrin", "Fenwick", "Talley", "Delmar", "Aoki", "Osei", "Kellan", "Alder", "Wells", "Rios", "Brody",
        "Zhou", "Callow", "Bates", "Rao", "Lenox", "Silva", "Adebayo", "Baird", "Lozano", "Thorne", "Duarte",
        "Halden", "Cruz", "Vale", "Renwick", "Okoro", "Santos", "Ember", "Amari", "Navin", "Han", "Raine",
        "March", "Hayes", "Kwon", "Fenton", "Blair", "Sato", "Bowen", "Costa", "Voss", "Marlow"
    ];

    private readonly IReadOnlyList<FootballRosterEntry> harborRoster, mesaRoster;
    private readonly FootballRosterEntry?[] selections = new FootballRosterEntry?[22];
    private bool rotateEdge;

    private static IReadOnlyList<FootballRosterEntry> BuildRoster(bool home, bool college)
    {
        var jerseys = home ? Harbor : Mesa;
        var entries = new List<FootballRosterEntry>();
        for (int depth = 0; depth < (college ? 5 : 3); depth++)
        for (int slot = 0; slot < jerseys.Length; slot++)
        {
            if (depth >= jerseys[slot].Length || !college && depth == 2 && !ThreeDeep.Contains(slot)) continue;
            int id = (home ? 0 : 110) + depth * 22 + slot;
            string name = $"{First[id % First.Length]} {Last[id * 7 % Last.Length]}";
            bool speedster = (slot + (home ? 0 : 1)) % 3 == 0;
            int adjustment = depth switch { 1 => speedster ? 6 : -7, 2 => speedster ? -7 : 6, 3 => -10, 4 => 3, _ => 0 };
            entries.Add(new(slot, jerseys[slot][depth], name, BasePace[slot] + adjustment));
        }
        return entries.AsReadOnly();
    }

    public IReadOnlyList<FootballRosterEntry> Roster(bool home) => home ? harborRoster : mesaRoster;
    public int Starter(bool home, int slot) => Selected(home, slot).Number;

    public void Substitute(int slot, int number)
    {
        if (Phase != FootballPhase.Ready) throw new InvalidOperationException("Change personnel before the snap.");
        if ((uint)slot >= 22) throw new ArgumentOutOfRangeException(nameof(slot));
        selections[slot] = harborRoster.FirstOrDefault(p => p.Slot == slot && p.Number == number)
            ?? throw new ArgumentOutOfRangeException(nameof(number), "Select a Harbor player at this position.");
        if ((slot < 11) == HomeOffense) Dress(players[slot % 11], slot);
    }

    private FootballRosterEntry Selected(bool home, int slot)
    {
        if ((uint)slot >= 22) throw new ArgumentOutOfRangeException(nameof(slot));
        if (home && selections[slot] is { } choice) return choice;
        bool reserve = slot == 1 && home == HomeOffense && Play == FootballPlay.Dive ||
            slot == 18 && home != HomeOffense && rotateEdge;
        return Roster(home)[slot + (reserve ? 22 : 0)];
    }

    private void Dress(FootballPlayer player, int slot)
    {
        var entry = Selected(player.Home, slot);
        player.Number = entry.Number;
        player.SpeedScale = (float)entry.Pace / BasePace[slot];
    }
}
