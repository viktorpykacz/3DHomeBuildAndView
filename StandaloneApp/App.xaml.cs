using System;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Threading;

namespace HomeBuilderStandalone;

/// <summary>
/// Interaction logic for App.xaml
/// </summary>
public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        AppLogger.Initialize();

        DispatcherUnhandledException += OnDispatcherUnhandledException;
        AppDomain.CurrentDomain.UnhandledException += OnDomainUnhandledException;
        TaskScheduler.UnobservedTaskException += OnUnobservedTaskException;

        base.OnStartup(e);
    }

    protected override void OnExit(ExitEventArgs e)
    {
        AppLogger.Info("HOST", $"Zamykanie aplikacji (ExitCode={e.ApplicationExitCode}).");
        base.OnExit(e);
    }

    private void OnDispatcherUnhandledException(object sender, DispatcherUnhandledExceptionEventArgs e)
    {
        AppLogger.Error("WPF", "Nieobsłużony wyjątek wątku UI (DispatcherUnhandledException)", e.Exception);
    }

    private void OnDomainUnhandledException(object sender, UnhandledExceptionEventArgs e)
    {
        AppLogger.Error("DOMAIN", $"Krytyczny wyjątek domeny (IsTerminating={e.IsTerminating})", e.ExceptionObject as Exception);
    }

    private void OnUnobservedTaskException(object? sender, UnobservedTaskExceptionEventArgs e)
    {
        AppLogger.Error("TASK", "Nieobsłużony wyjątek w zadaniu asynchronicznym (UnobservedTaskException)", e.Exception);
        e.SetObserved();
    }
}

