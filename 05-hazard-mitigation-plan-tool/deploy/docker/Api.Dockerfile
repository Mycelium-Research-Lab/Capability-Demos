FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/Api/HazardRiskExplorer.Api.csproj src/Api/
RUN dotnet restore src/Api/HazardRiskExplorer.Api.csproj
COPY src/Api/ src/Api/
WORKDIR /src/src/Api
RUN dotnet publish -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "HazardRiskExplorer.Api.dll"]
