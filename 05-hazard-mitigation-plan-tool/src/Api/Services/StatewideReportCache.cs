using System.Collections.Concurrent;

namespace HazardRiskExplorer.Api.Services;

public sealed class StatewideReportCache
{
    private static readonly TimeSpan Ttl = TimeSpan.FromSeconds(20);
    private const int MaxEntries = 32;

    private readonly ConcurrentDictionary<string, CacheSlot> _slots = new(StringComparer.Ordinal);
    private long _generation;

    public async Task<byte[]> GetOrCreateAsync(
        string cacheKey,
        Func<CancellationToken, Task<byte[]>> factory,
        CancellationToken ct)
    {
        var currentGen = Volatile.Read(ref _generation);
        var slot = _slots.GetOrAdd(cacheKey, _ => new CacheSlot());

        if (slot.TryRead(currentGen, out var cached))
        {
            return cached;
        }

        await slot.Gate.WaitAsync(ct);
        try
        {
            currentGen = Volatile.Read(ref _generation);
            if (slot.TryRead(currentGen, out cached))
            {
                return cached;
            }

            var bytes = await factory(ct);
            if (_slots.Count > MaxEntries)
            {
                _slots.Clear();
                _slots[cacheKey] = slot;
            }
            slot.Write(currentGen, bytes);
            return bytes;
        }
        finally
        {
            slot.Gate.Release();
        }
    }

    public void Invalidate()
    {
        Interlocked.Increment(ref _generation);
    }

    private sealed class CacheSlot
    {
        public SemaphoreSlim Gate { get; } = new(1, 1);
        private byte[]? _bytes;
        private long _generation;
        private DateTime _storedAtUtc;

        public bool TryRead(long expectedGeneration, out byte[] bytes)
        {
            var currentBytes = _bytes;
            if (currentBytes is not null
                && Volatile.Read(ref _generation) == expectedGeneration
                && DateTime.UtcNow - _storedAtUtc < Ttl)
            {
                bytes = currentBytes;
                return true;
            }

            bytes = [];
            return false;
        }

        public void Write(long generation, byte[] bytes)
        {
            _bytes = bytes;
            _storedAtUtc = DateTime.UtcNow;
            Volatile.Write(ref _generation, generation);
        }
    }
}
