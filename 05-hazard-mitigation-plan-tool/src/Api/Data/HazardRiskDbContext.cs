using HazardRiskExplorer.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HazardRiskExplorer.Api.Data;

public sealed class HazardRiskDbContext(DbContextOptions<HazardRiskDbContext> options) : DbContext(options)
{
    public DbSet<County> Counties => Set<County>();
    public DbSet<CountyHazard> CountyHazards => Set<CountyHazard>();
    public DbSet<DisasterDeclaration> DisasterDeclarations => Set<DisasterDeclaration>();
    public DbSet<MitigationProject> MitigationProjects => Set<MitigationProject>();
    public DbSet<CountyPlan> CountyPlans => Set<CountyPlan>();
    public DbSet<UserRoleAssignment> UserRoleAssignments => Set<UserRoleAssignment>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<County>(entity =>
        {
            entity.HasKey(c => c.Fips);
            entity.Property(c => c.Fips).HasColumnType("char(5)").IsFixedLength();
            entity.Property(c => c.UpdatedAtUtc).HasPrecision(3);
            entity.HasIndex(c => c.RiskScore).IsDescending();
            entity.HasIndex(c => c.Region);
        });

        modelBuilder.Entity<CountyHazard>(entity =>
        {
            entity.Property(h => h.CountyFips).HasColumnType("char(5)").IsFixedLength();
            entity.HasIndex(h => new { h.CountyFips, h.HazardType }).IsUnique();
            entity.HasOne(h => h.County)
                .WithMany(c => c.Hazards)
                .HasForeignKey(h => h.CountyFips)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DisasterDeclaration>(entity =>
        {
            entity.Property(d => d.CountyFips).HasColumnType("char(5)").IsFixedLength();
            entity.Property(d => d.DeclarationDateUtc).HasPrecision(3);
            entity.Property(d => d.IncidentBeginDateUtc).HasPrecision(3);
            entity.Property(d => d.IncidentEndDateUtc).HasPrecision(3);
            entity.HasIndex(d => new { d.CountyFips, d.DeclarationDateUtc }).IsDescending(false, true);
            entity.HasOne(d => d.County)
                .WithMany(c => c.Disasters)
                .HasForeignKey(d => d.CountyFips)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<MitigationProject>(entity =>
        {
            entity.Property(p => p.CountyFips).HasColumnType("char(5)").IsFixedLength();
            entity.Property(p => p.CreatedAtUtc).HasPrecision(3);
            entity.Property(p => p.UpdatedAtUtc).HasPrecision(3);
            entity.Property(p => p.TargetCompletionDateUtc).HasPrecision(3);
            entity.HasIndex(p => p.ProjectCode).IsUnique();
            entity.HasIndex(p => p.CountyFips);
            entity.HasIndex(p => p.Status);
            entity.HasOne(p => p.County)
                .WithMany(c => c.MitigationProjects)
                .HasForeignKey(p => p.CountyFips)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<CountyPlan>(entity =>
        {
            entity.Property(p => p.CountyFips).HasColumnType("char(5)").IsFixedLength();
            entity.Property(p => p.AdoptionDateUtc).HasPrecision(3);
            entity.Property(p => p.ExpirationDateUtc).HasPrecision(3);
            entity.Property(p => p.UpdatedAtUtc).HasPrecision(3);
            entity.HasIndex(p => p.CountyFips).IsUnique();
            entity.HasIndex(p => p.Status);
            entity.HasOne(p => p.County)
                .WithOne(c => c.Plan)
                .HasForeignKey<CountyPlan>(p => p.CountyFips)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserRoleAssignment>(entity =>
        {
            entity.Property(u => u.UpdatedAtUtc).HasPrecision(3);
            entity.HasIndex(u => u.Email).IsUnique();
        });

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.Property(a => a.TimestampUtc).HasPrecision(3);
            entity.HasIndex(a => a.TimestampUtc).IsDescending();
            entity.HasIndex(a => a.Action);
        });
    }
}
